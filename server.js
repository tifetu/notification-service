const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// MongoDB Connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://mongo:27017/cafe_notifications');
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    setTimeout(connectDB, 5000);
  }
};

// Notification Schema
const notificationSchema = new mongoose.Schema({
  type: { type: String, enum: ['email', 'sms', 'push'], required: true },
  recipient: String,
  subject: String,
  message: String,
  status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
  metadata: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
  sentAt: Date
});

const Notification = mongoose.model('Notification', notificationSchema);

// Email Transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Routes
app.get('/health', (req, res) => {
  res.json({ status: 'Notification Service is running' });
});

app.get('/notifications', async (req, res) => {
  try {
    const notifications = await Notification.find();
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/notifications', async (req, res) => {
  try {
    const { type, recipient, subject, message, metadata } = req.body;
    
    const notification = new Notification({
      type,
      recipient,
      subject,
      message,
      metadata
    });

    if (type === 'email') {
      try {
        await transporter.sendMail({
          from: process.env.SMTP_USER,
          to: recipient,
          subject,
          text: message
        });
        notification.status = 'sent';
        notification.sentAt = new Date();
      } catch (error) {
        console.error('Email send error:', error);
        notification.status = 'failed';
      }
    }

    await notification.save();
    res.status(201).json(notification);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/notifications/:id', async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ error: 'Notification not found' });
    res.json(notification);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
const PORT = process.env.PORT || 3005;
connectDB();
app.listen(PORT, () => console.log(`Notification Service running on port ${PORT}`));
