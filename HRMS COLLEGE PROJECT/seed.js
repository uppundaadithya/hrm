require('dotenv').config();
const fs = require('fs');
const path = require('path');
const csvParse = require('csv-parse');
const mongoose = require('mongoose');
const Faculty = require('./models/Faculty');

async function connect() {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
}

async function seedFromCsv(filePath, roleCategory) {
    return new Promise((resolve, reject) => {
        const rows = [];
        fs.createReadStream(filePath)
            .pipe(csvParse({ columns: true, trim: true }))
            .on('data', (row) => rows.push(row))
            .on('end', async () => {
                try {
                    const docs = rows.map(r => ({
                        name: r.name || r.Name || r.NAME,
                        role: r.role || r.Role || r.DESIGNATION || r.Designation || r.designation,
                        department: r.department || r.Department || r.dept || r.Dept,
                        email: r.email || r.Email || r.EMAIL,
                        roleCategory
                    }));
                    await Faculty.insertMany(docs, { ordered: false });
                    console.log(`Seeded ${docs.length} docs from ${path.basename(filePath)}`);
                    resolve();
                } catch (err) {
                    console.error('Error inserting docs', err.message);
                    resolve();
                }
            })
            .on('error', (err) => reject(err));
    });
}

(async () => {
    await connect();
    // change these filenames if your CSV field names differ
    const files = [
        { file: path.join(__dirname, 'Copy of faculty_data(1) (1).csv'), roleCategory: 'teaching' },
        { file: path.join(__dirname, 'Copy of faculty_data(1).csv'), roleCategory: 'non-teaching' }
    ];
    for (const f of files) {
        if (fs.existsSync(f.file)) {
            await seedFromCsv(f.file, f.roleCategory);
        } else {
            console.warn('File not found:', f.file);
        }
    }
    mongoose.connection.close();
    console.log('Seed finish');
})();
