
import React, { useState, useEffect } from 'react';
import { encryptFile, decryptFile } from './cryptoUtils';
import './App.css';

const API_URL = 'http://localhost:3001';

function App() {
    const [file, setFile] = useState(null);
    const [publicKey, setPublicKey] = useState('');
    const [privateKey, setPrivateKey] = useState('');
    const [fileId, setFileId] = useState('');
    const [status, setStatus] = useState('');

   
    useEffect(() => {
        const savedPublicKey = localStorage.getItem('rsaPublicKey');
        if (savedPublicKey) {
            setPublicKey(savedPublicKey);
        }
    }, []);

    const handleSavePublicKey = () => {
        localStorage.setItem('rsaPublicKey', publicKey);
        setStatus('Public key saved to browser local storage.');
    };

    const handleEncryptAndUpload = async () => {
        if (!file || !publicKey) {
            setStatus('Please select a file and provide a public key.');
            return;
        }
        setStatus('Encrypting file...');
        try {
            const { encryptedFileBlob, encryptedKeyBlob } = await encryptFile(file, publicKey);

            const formData = new FormData();
            formData.append('encryptedFile', encryptedFileBlob, file.name);
            formData.append('encryptedKey', encryptedKeyBlob, 'aes.key');

            setStatus('Uploading file...');
            const response = await fetch(`${API_URL}/upload`, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) throw new Error('Upload failed.');

            const result = await response.json();
            setStatus(`File uploaded successfully! Your File ID is: ${result.id}`);
            setFileId(result.id);
        } catch (error) {
            console.error(error);
            setStatus(`Error: ${error.message}`);
        }
    };

    const handleDownloadAndDecrypt = async () => {
        if (!fileId || !privateKey) {
            setStatus('Please provide a File ID and your private key.');
            return;
        }
        setStatus('Downloading file...');
        try {
            const response = await fetch(`${API_URL}/download/${fileId}`);
            if (!response.ok) throw new Error('Download failed.');

            const { encryptedFile, encryptedKey } = await response.json();

            setStatus('Decrypting file...');
            const { fileContent, filename } = await decryptFile(encryptedFile, encryptedKey, privateKey);

           
            const blob = new Blob([fileContent]);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `decrypted_${fileId}.dat`; 
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            setStatus(`File decrypted and downloaded successfully!`);

        } catch (error) {
            console.error(error);
            setStatus(`Error: ${error.message}`);
        }
    };


    return (
        <div className="App">
            <header className="App-header">
                <h1>File Encryption and Decryption</h1>
            </header>
            <main>
                <div className="card">
                    <h2>1. Encryption & Upload</h2>
                    <p>Select a file and provide the recipient's public key to encrypt and upload.</p>
                    <textarea
                        placeholder="Paste your RSA Public Key (HEX)"
                        value={publicKey}
                        onChange={(e) => setPublicKey(e.target.value)}
                    />
                    <button onClick={handleSavePublicKey}>Save Public Key in Browser</button>
          <div className="file-input-container">
  
  <label htmlFor="file-upload" className="custom-file-upload">
    Choose File
  </label>

  <input
    id="file-upload"
    type="file"
    className="visually-hidden"
    onChange={(e) => setFile(e.target.files[0])}
  />

  {file && <span className="file-name">{file.name}</span>}
</div>
                    <button onClick={handleEncryptAndUpload}>Encrypt & Upload</button>
                </div>

                <div className="card">
                    <h2>2. Decryption & Download</h2>
                    <p>Enter the File ID and your private key to download and decrypt the file.</p>
                    <input
                        type="text"
                        placeholder="Enter File ID"
                        value={fileId}
                        onChange={(e) => setFileId(e.target.value)}
                    />
                    <textarea
                        placeholder="Paste your RSA Private Key (HEX). This is NEVER stored."
                        value={privateKey}
                        onChange={(e) => setPrivateKey(e.target.value)}
                    />
                    <button onClick={handleDownloadAndDecrypt}>Download & Decrypt</button>
                </div>
            </main>
            <footer>
                <h3>Status</h3>
                <p className="status">{status}</p>
            </footer>
        </div>
    );
}

export default App;