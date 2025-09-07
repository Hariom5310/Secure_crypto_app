
function hexToArrayBuffer(hex) {
    if (hex.length % 2 !== 0) {
        throw new Error("Invalid hex string");
    }
    const typedArray = new Uint8Array(hex.match(/[\da-f]{2}/gi).map(h => parseInt(h, 16)));
    return typedArray.buffer;
}


function arrayBufferToHex(buffer) {
    return Array.prototype.map.call(new Uint8Array(buffer), x => ('00' + x.toString(16)).slice(-2)).join('');
}


async function importRsaPublicKey(hexKey) {
    const keyBuffer = hexToArrayBuffer(hexKey);
    return await window.crypto.subtle.importKey(
        'spki', 
        keyBuffer,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        true,
        ['encrypt']
    );
}


async function importRsaPrivateKey(hexKey) {
    const keyBuffer = hexToArrayBuffer(hexKey);
    return await window.crypto.subtle.importKey(
        'pkcs8', 
        keyBuffer,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        true,
        ['decrypt']
    );
}


export async function encryptFile(file, rsaPublicKeyHex) {

    const fileBuffer = await file.arrayBuffer();

   
    const aesKey = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
    );

   
    const fileHash = await window.crypto.subtle.digest('SHA-256', fileBuffer);


    const payloadBuffer = new Uint8Array(fileHash.byteLength + fileBuffer.byteLength);
    payloadBuffer.set(new Uint8Array(fileHash), 0);
    payloadBuffer.set(new Uint8Array(fileBuffer), fileHash.byteLength);

    const iv = window.crypto.getRandomValues(new Uint8Array(12)); 
    const encryptedPayload = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        aesKey,
        payloadBuffer
    );

    
    const encryptedFileWithIv = new Uint8Array(iv.length + encryptedPayload.byteLength);
    encryptedFileWithIv.set(iv, 0);
    encryptedFileWithIv.set(new Uint8Array(encryptedPayload), iv.length);

    const rsaPublicKey = await importRsaPublicKey(rsaPublicKeyHex);
    const exportedAesKeyRaw = await window.crypto.subtle.exportKey('raw', aesKey);
    const encryptedAesKey = await window.crypto.subtle.encrypt(
        { name: 'RSA-OAEP' },
        rsaPublicKey,
        exportedAesKeyRaw
    );

    return {
        encryptedFileBlob: new Blob([encryptedFileWithIv]),
        encryptedKeyBlob: new Blob([encryptedAesKey]),
    };
}



 
export async function decryptFile(encryptedFileHex, encryptedKeyHex, rsaPrivateKeyHex) {
    const rsaPrivateKey = await importRsaPrivateKey(rsaPrivateKeyHex);
    const encryptedKeyBuffer = hexToArrayBuffer(encryptedKeyHex);


    const decryptedAesKeyRaw = await window.crypto.subtle.decrypt(
        { name: 'RSA-OAEP' },
        rsaPrivateKey,
        encryptedKeyBuffer
    );

    const aesKey = await window.crypto.subtle.importKey(
        'raw',
        decryptedAesKeyRaw,
        { name: 'AES-GCM', length: 256 },
        true,
        ['decrypt']
    );

    
    const encryptedFileBuffer = hexToArrayBuffer(encryptedFileHex);
    const iv = encryptedFileBuffer.slice(0, 12);
    const encryptedPayload = encryptedFileBuffer.slice(12);

    const decryptedPayload = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv },
        aesKey,
        encryptedPayload
    );

    
    const originalHash = decryptedPayload.slice(0, 32); 
    const fileContent = decryptedPayload.slice(32);

    const newlyCalculatedHash = await window.crypto.subtle.digest('SHA-256', fileContent);

    
    const originalHashHex = arrayBufferToHex(originalHash);
    const newHashHex = arrayBufferToHex(newlyCalculatedHash);

    if (originalHashHex !== newHashHex) {
        throw new Error("Integrity check failed: File has been tampered with or is corrupted.");
    }

    return { fileContent, filename: 'decrypted-file' }; 
}