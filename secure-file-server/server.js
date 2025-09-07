
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}

app.use(cors());
app.use(express.json());


const upload = multer({ storage: multer.memoryStorage() });

const fileStore = {};

app.post('/upload', upload.fields([{ name: 'encryptedFile' }, { name: 'encryptedKey' }]), (req, res) => {
    if (!req.files || !req.files.encryptedFile || !req.files.encryptedKey) {
        return res.status(400).send('Missing files for upload.');
    }

    const id = uuidv4();
    const fileData = req.files.encryptedFile[0].buffer;
    const keyData = req.files.encryptedKey[0].buffer;

    const filePath = path.join(uploadsDir, `${id}.data`);
    const keyPath = path.join(uploadsDir, `${id}.key`);

    try {
        fs.writeFileSync(filePath, fileData);
        fs.writeFileSync(keyPath, keyData);
        console.log(`Stored files for ID: ${id}`);
        res.status(200).json({ id: id });
    } catch (error) {
        console.error('File storage failed:', error);
        res.status(500).send('Could not store files.');
    }
});

app.get('/download/:id', (req, res) => {
    const { id } = req.params;
    const filePath = path.join(uploadsDir, `${id}.data`);
    const keyPath = path.join(uploadsDir, `${id}.key`);

    if (fs.existsSync(filePath) && fs.existsSync(keyPath)) {
        const fileData = fs.readFileSync(filePath);
        const keyData = fs.readFileSync(keyPath);

        res.status(200).json({
            encryptedFile: fileData.toString('hex'), 
            encryptedKey: keyData.toString('hex'),   
        });
    } else {
        res.status(404).send('File not found.');
    }
});

app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});