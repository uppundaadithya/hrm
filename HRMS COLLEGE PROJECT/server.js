require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Faculty = require('./models/Faculty');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname)));

const port = process.env.PORT || 5000;

// Connect to MongoDB
(async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/hrms';
    await mongoose.connect(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
})();

// GET /api/faculty?role=teaching|non-teaching
app.get('/api/faculty', async (req, res) => {
  try {
    const collection = req.query.collection;
    const role = req.query.role;
    const filter = {};
    if (role) filter.roleCategory = role;
    // Helper: normalize records so frontend gets consistent keys
    const normalize = (doc) => {
      const row = (doc && typeof doc.toObject === 'function') ? doc.toObject() : { ...doc };
      return {
        facultyId: row.facultyId || row.FacultyID || row['Faculty ID'] || row['Faculty Id'] || row['Faculty_ID'],
        name: row.name || row.Name || row.NAME || row['Full Name'] || row.fullName || row['Name '],
        role: row.role || row.Role || row.DESIGNATION || row.Designation || row.designation,
        department: row.department || row.Department || row.dept || row.Dept || row['Department '],
        email: row.email || row.Email || row.EMAIL,
        raw: row
      }
    }
    // If a collection name is explicitly provided, return rows from that collection directly
    const connDb = mongoose.connection.db;
    if (collection) {
      try {
        const col = connDb.collection(collection);
        const arr = await col.find(role ? { roleCategory: role } : {}).toArray();
        return res.json(arr.map(d => normalize(d)));
      } catch (err) {
        console.warn('Failed to read collection:', collection, err.message);
        return res.status(400).json({ error: 'Invalid collection name or read failed' });
      }
    }

    // Try the Mongoose model first (this is what seed.js uses)
    const docs = await Faculty.find(filter).sort({ name: 1 });
    if (docs && docs.length) return res.json(docs.map(d => normalize(d)));

    // If model query returned nothing, try fallback collection names that may exist
    const roleCollections = {
      'teaching': ['faculty', 'faculties', 'teaching'],
      'non-teaching': ['non - teaching', 'non-teaching', 'non_teaching', 'nonteaching']
    }
    let found = [];
    if (role && roleCollections[role]) {
      for (const colName of roleCollections[role]) {
        try {
          const col = connDb.collection(colName);
          if (!col) continue;
          const arr = await col.find({}).toArray();
          if (arr && arr.length) {
            found = arr.map(d => normalize(d));
            break;
          }
        } catch (err) {
          // ignore and continue
        }
      }
      if (found && found.length) return res.json(found);
    }

    // If still nothing, try any collection that contains `roleCategory` or name fields
    try {
      const names = await connDb.listCollections().toArray();
      for (const n of names) {
        try {
          const col = connDb.collection(n.name);
          const arr = await col.find(role ? { roleCategory: role } : {}).limit(200).toArray();
          if (arr && arr.length) {
            return res.json(arr.map(d => normalize(d)));
          }
        } catch (err) {
          // ignore
        }
      }
    } catch (err) {
      // ignore
    }

    // nothing found — return empty array
    res.json([]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch faculty data' });
  }
});

// Debug: list collections in the current database (for troubleshooting)
app.get('/api/collections', async (req, res) => {
  try {
    const names = await mongoose.connection.db.listCollections().toArray();
    // Try to guess which role each collection could belong to (very basic heuristic)
    const result = names.map(n => {
      const lc = n.name.toLowerCase();
      let suggestedRole = null;
      if (lc.includes('non') || lc.includes('support') || lc.includes('admin')) suggestedRole = 'non-teaching';
      if (lc.includes('faculty') || lc.includes('teach') || lc.includes('prof')) suggestedRole = suggestedRole || 'teaching';
      return { name: n.name, suggestedRole };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to list collections' });
  }
});

// GET a single faculty by uid (uid can be ObjectId string or facultyId value)
app.get('/api/faculty/id/:uid', async (req, res) => {
  try {
    const uid = req.params.uid;
    const qc = req.query.collection;
    const normalize = (doc) => {
      const row = (doc && typeof doc.toObject === 'function') ? doc.toObject() : { ...doc };
      return {
        facultyId: row.facultyId || row.FacultyID || row['Faculty ID'] || row['Faculty Id'] || row['Faculty_ID'],
        name: row.name || row.Name || row.NAME || row['Full Name'] || row.fullName || row['Name '],
        role: row.role || row.Role || row.DESIGNATION || row.Designation || row.designation,
        department: row.department || row.Department || row.dept || row.Dept || row['Department '],
        email: row.email || row.Email || row.EMAIL,
        raw: row
      }
    }

    // If a specific collection was provided, try it first
    if (qc) {
      try {
        const col = connDb.collection(qc);
        if (mongoose.Types.ObjectId.isValid(uid)) {
          const byid = await col.findOne({ _id: new mongoose.Types.ObjectId(uid) });
          if (byid) return res.json(normalize(byid));
        }
        const byfid = await col.findOne({ $or: [{ facultyId: uid }, { FacultyID: uid }, { 'Faculty ID': uid }, { 'Faculty Id': uid }] });
        if (byfid) return res.json(normalize(byfid));
      } catch (err) {
        // ignore and continue
      }
    }

    // Try by Mongoose model first (by _id or facultyId)
    let doc = null;
    if (mongoose.Types.ObjectId.isValid(uid)) {
      doc = await Faculty.findById(uid);
    }
    if (!doc) doc = await Faculty.findOne({ facultyId: uid });
    if (doc) return res.json(normalize(doc));

    // fallback: search raw collections
    const connDb = mongoose.connection.db;
    const names = await connDb.listCollections().toArray();
    for (const n of names) {
      try {
        const col = connDb.collection(n.name);
        // try searching by _id if possible
        if (mongoose.Types.ObjectId.isValid(uid)) {
          const arr = await col.findOne({ _id: new mongoose.Types.ObjectId(uid) });
          if (arr) return res.json(normalize(arr));
        }
        // try common faculty id fields
        const arr2 = await col.findOne({ $or: [{ facultyId: uid }, { FacultyID: uid }, { 'Faculty ID': uid }, { 'Faculty Id': uid }, { Name: uid }] });
        if (arr2) return res.json(normalize(arr2));
      } catch (err) {
        // ignore
      }
    }
    res.status(404).json({ error: 'Faculty not found' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch faculty detail' });
  }
});

// serve the dashboard HTML page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// health
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(port, () => console.log(`Server listening at http://localhost:${port}`));
