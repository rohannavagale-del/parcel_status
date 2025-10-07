// server.js - Main Express Server for Smart Parcel Pickup System

const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const app = express();
const PORT = 3000;

// Middleware setup
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Set EJS as view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Path to JSON database file
const DATA_FILE = path.join(__dirname, 'data', 'parcels.json');

// Helper function to read parcels from JSON file
async function readParcels() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    // If file doesn't exist, return empty array
    return [];
  }
}

// Helper function to write parcels to JSON file
async function writeParcels(parcels) {
  try {
    // Ensure data directory exists
    await fs.mkdir(path.join(__dirname, 'data'), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(parcels, null, 2));
  } catch (error) {
    console.error('Error writing to file:', error);
    throw error;
  }
}

// Helper function to generate random 6-digit pickup code
function generatePickupCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Routes

// Homepage - Display navigation links
app.get('/', (req, res) => {
  res.render('index');
});

// Log new parcel - Display form
app.get('/log', (req, res) => {
  res.render('log', { error: null });
});

// Log new parcel - Handle form submission
app.post('/log', async (req, res) => {
  try {
    const { recipient, phone, description } = req.body;
    
    // Validate input
    if (!recipient || !phone || !description) {
      return res.status(400).render('log', { error: 'Missing required fields' });
    }

    // Read existing parcels
    const parcels = await readParcels();

    // Create new parcel object
    const newParcel = {
      id: Date.now().toString(), // Simple unique ID using timestamp
      recipient,
      phone,
      description,
      status: 'Pending',
      pickupCode: generatePickupCode(),
      timestamp: new Date().toISOString()
    };

    // Add new parcel to array
    parcels.push(newParcel);

    // Save to file
    await writeParcels(parcels);

    // Render success page with parcel details
    return res.render('success', { 
      parcel: newParcel,
      error: null
    });
  } catch (error) {
    console.error('Error logging parcel:', error);
    res.status(500).send('Error logging parcel');
  }
});

// View all parcels
app.get('/parcels', async (req, res) => {
  try {
    const parcels = await readParcels();
    res.render('parcels', { parcels });
  } catch (error) {
    console.error('Error reading parcels:', error);
    res.status(500).send('Error reading parcels');
  }
});

// Pickup form - Display form to enter pickup code
app.get('/pickup', (req, res) => {
  res.render('pickup', { error: null, success: null });
});

// Pickup form - Handle pickup code submission
app.post('/pickup', async (req, res) => {
  try {
    const { pickupCode } = req.body;

    if (!pickupCode) {
      return res.render('pickup', { 
        error: 'Please enter a pickup code', 
        success: null 
      });
    }

    // Read parcels
    const parcels = await readParcels();

    // Find parcel with matching pickup code
    const parcelIndex = parcels.findIndex(p => p.pickupCode === pickupCode);

    if (parcelIndex === -1) {
      return res.render('pickup', { 
        error: 'Invalid pickup code', 
        success: null 
      });
    }

    // Check if already picked up
    if (parcels[parcelIndex].status === 'Picked Up') {
      return res.render('pickup', { 
        error: 'This parcel has already been picked up', 
        success: null 
      });
    }

    // Update status to Picked Up
    parcels[parcelIndex].status = 'Picked Up';
    parcels[parcelIndex].pickupTimestamp = new Date().toISOString();

    // Save updated parcels
    await writeParcels(parcels);

    // Redirect to success page with the picked up parcel
    res.render('success', { 
      parcel: parcels[parcelIndex],
      pickupSuccess: true
    });
  } catch (error) {
    console.error('Error processing pickup:', error);
    res.status(500).send('Error processing pickup');
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Smart Parcel Pickup System running on http://localhost:${PORT}`);
});