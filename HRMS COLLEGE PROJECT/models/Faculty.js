const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  name: { type: String, required: true },
  role: { type: String },
  department: { type: String },
  email: { type: String },
  roleCategory: { type: String, enum: ['teaching', 'non-teaching'], required: true }
}, { timestamps: true });

module.exports = mongoose.model('Faculty', facultySchema);
