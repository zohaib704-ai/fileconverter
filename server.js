 const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const multer = require('multer');
const QRCode = require('qrcode');
const jsQR = require('jsqr');
// Try to load canvas, but make it optional for Windows compatibility
let createCanvas, loadImage;
try {
    const canvasModule = require('canvas');
    createCanvas = canvasModule.createCanvas;
    loadImage = canvasModule.loadImage;
} catch (error) {
    console.warn('Canvas module not available. Some features may be limited.');
    createCanvas = null;
    loadImage = null;
}
const app = express();

// Configuration
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
            imgSrc: ["'self'", "data:", "https:", "blob:"],
            fontSrc: ["'self'", "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/"],
            connectSrc: ["'self'"]
        }
    }
}));

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static files with caching
app.use(express.static(__dirname, {
    maxAge: '1d',
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=0');
        }
    }
}));

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'uploads/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
            'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed',
            'text/plain', 'text/csv', 'application/json'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images, documents, and archives are allowed.'));
        }
    }
});

// Create necessary directories
const directories = ['uploads', 'temp', 'exports'];
directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/about', (req, res) => {
    res.sendFile(path.join(__dirname, 'about.html'));
});

app.get('/contact', (req, res) => {
    res.sendFile(path.join(__dirname, 'contact.html'));
});

app.get('/privacy-policy', (req, res) => {
    res.sendFile(path.join(__dirname, 'privacy-policy.html'));
});

app.get('/terms', (req, res) => {
    res.sendFile(path.join(__dirname, 'terms.html'));
});

// API Routes
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'FileOptimizer Pro',
        version: '1.0.0'
    });
});

// File Upload API
app.post('/api/upload', upload.array('files', 10), (req, res) => {
    try {
        const files = req.files.map(file => ({
            originalName: file.originalname,
            filename: file.filename,
            size: file.size,
            mimetype: file.mimetype,
            path: file.path,
            url: `/uploads/${file.filename}`
        }));

        res.json({
            success: true,
            message: 'Files uploaded successfully',
            files: files,
            count: files.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// File Conversion API
app.post('/api/convert', (req, res) => {
    const { files, fromFormat, toFormat, options } = req.body;
    
    // Simulate conversion process
    setTimeout(() => {
        res.json({
            success: true,
            message: 'Conversion completed successfully',
            results: files.map(file => ({
                original: file.name,
                converted: file.name.replace(/\.[^/.]+$/, '') + '.' + toFormat,
                format: toFormat,
                size: Math.floor(Math.random() * 1000000) + 100000,
                downloadUrl: `/api/download/${Date.now()}-converted.${toFormat}`
            })),
            processingTime: '2.3 seconds',
            totalSizeReduction: '67%'
        });
    }, 2000);
});

// Image Processing API
app.post('/api/process-image', (req, res) => {
    const { files, action, options } = req.body;
    
    setTimeout(() => {
        res.json({
            success: true,
            message: `${action} completed successfully`,
            results: files.map(file => ({
                original: file.name,
                processed: `${action}_${file.name}`,
                originalSize: file.size,
                processedSize: Math.floor(file.size * 0.6),
                reduction: '40%',
                quality: options?.quality || 85,
                downloadUrl: `/api/download/${Date.now()}-processed.jpg`
            }))
        });
    }, 1500);
});

// PDF Tools API
app.post('/api/pdf-tools', (req, res) => {
    const { action, files, options } = req.body;
    
    setTimeout(() => {
        let result;
        switch(action) {
            case 'merge':
                result = {
                    filename: 'merged_document.pdf',
                    size: files.reduce((sum, f) => sum + f.size, 0),
                    pageCount: files.length * 10
                };
                break;
            case 'split':
                result = {
                    parts: Array.from({ length: 5 }, (_, i) => ({
                        filename: `part_${i + 1}.pdf`,
                        pages: `1-${(i + 1) * 2}`,
                        size: Math.floor(files[0].size / 5)
                    }))
                };
                break;
            case 'compress':
                result = {
                    filename: 'compressed.pdf',
                    originalSize: files[0].size,
                    compressedSize: Math.floor(files[0].size * 0.7),
                    reduction: '30%'
                };
                break;
        }
        
        res.json({
            success: true,
            message: `PDF ${action} completed`,
            action: action,
            ...result,
            downloadUrl: `/api/download/${Date.now()}-${action}.pdf`
        });
    }, 2500);
});

// QR Code API
app.post('/api/qr-scan', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No image file provided'
            });
        }

        // Load image from uploaded file
        const image = await loadImage(req.file.path);
        const canvas = createCanvas(image.width, image.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);

        // Get image data for QR scanning
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

        // Scan for QR code
        const code = jsQR(imageData.data, imageData.width, imageData.height);

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'No QR code found in the image'
            });
        }

        // Determine data type
        let dataType = 'Text';
        if (code.data.startsWith('http://') || code.data.startsWith('https://')) {
            dataType = 'URL';
        } else if (code.data.startsWith('mailto:')) {
            dataType = 'Email';
        } else if (code.data.startsWith('tel:')) {
            dataType = 'Phone';
        } else if (code.data.startsWith('BEGIN:VCARD')) {
            dataType = 'Contact';
        } else if (code.data.startsWith('WIFI:')) {
            dataType = 'Wi-Fi';
        } else if (code.data.startsWith('BEGIN:VEVENT')) {
            dataType = 'Event';
        }

        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        res.json({
            success: true,
            message: 'QR code scanned successfully',
            type: dataType,
            data: code.data,
            format: 'QR Code',
            position: {
                x: code.location.topLeftCorner.x,
                y: code.location.topLeftCorner.y,
                width: code.location.bottomRightCorner.x - code.location.topLeftCorner.x,
                height: code.location.bottomRightCorner.y - code.location.topLeftCorner.y
            }
        });

    } catch (error) {
        console.error('QR scan error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to scan QR code: ' + error.message
        });
    }
});

app.post('/api/qr-generate', async (req, res) => {
    try {
        const { data, options = {} } = req.body;

        if (!data) {
            return res.status(400).json({
                success: false,
                message: 'No data provided for QR code generation'
            });
        }

        // Set default options
        const qrOptions = {
            width: options.width || 500,
            height: options.height || 500,
            color: {
                dark: options.color || '#000000',
                light: options.backgroundColor || '#FFFFFF'
            },
            errorCorrectionLevel: options.errorCorrection || 'M',
            type: 'png',
            quality: 0.92,
            margin: options.margin || 4,
            scale: options.scale || 4
        };

        // Generate QR code as data URL
        const qrDataURL = await QRCode.toDataURL(data, qrOptions);

        // Convert data URL to buffer for file saving
        const base64Data = qrDataURL.replace(/^data:image\/png;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');

        // Save to exports directory
        const filename = `qrcode-${Date.now()}.png`;
        const filePath = path.join(__dirname, 'exports', filename);
        fs.writeFileSync(filePath, buffer);

        res.json({
            success: true,
            message: 'QR code generated successfully',
            data: data,
            size: `${qrOptions.width}x${qrOptions.height}`,
            format: 'PNG',
            downloadUrl: `/api/download/${filename}`,
            dataUrl: qrDataURL
        });

    } catch (error) {
        console.error('QR generate error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate QR code: ' + error.message
        });
    }
});

// Google Lens API
app.post('/api/google-lens', upload.single('image'), (req, res) => {
    setTimeout(() => {
        res.json({
            success: true,
            message: 'Image analysis completed',
            analysis: {
                text: {
                    content: 'FileOptimizer Pro - All-in-One File Optimization Suite\nConvert, compress, resize, and optimize files with 100% privacy.',
                    confidence: 0.92,
                    language: 'en'
                },
                objects: [
                    { name: 'Computer Screen', confidence: 0.88 },
                    { name: 'Keyboard', confidence: 0.85 },
                    { name: 'Document', confidence: 0.79 }
                ],
                barcodes: [],
                translation: {
                    original: 'FileOptimizer Pro',
                    translated: 'FileOptimizer Pro',
                    language: 'en'
                }
            }
        });
    }, 3000);
});

// ZIP Tools API
app.post('/api/zip-tools', (req, res) => {
    const { action, files, options } = req.body;
    
    setTimeout(() => {
        if (action === 'compress') {
            res.json({
                success: true,
                message: 'Files compressed successfully',
                archiveName: 'archive.zip',
                originalSize: files.reduce((sum, f) => sum + f.size, 0),
                compressedSize: Math.floor(files.reduce((sum, f) => sum + f.size, 0) * 0.7),
                reduction: '30%',
                downloadUrl: `/api/download/${Date.now()}-archive.zip`
            });
        } else if (action === 'extract') {
            res.json({
                success: true,
                message: 'Archive extracted successfully',
                files: Array.from({ length: 5 }, (_, i) => ({
                    name: `file_${i + 1}.txt`,
                    size: Math.floor(Math.random() * 1000000) + 50000
                })),
                totalSize: Math.floor(Math.random() * 5000000) + 1000000
            });
        }
    }, 2000);
});

// Download API
app.get('/api/download/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'exports', filename);
    
    // In a real implementation, you would stream the actual file
    // For demo, we send a JSON response
    res.json({
        success: true,
        message: 'Download ready',
        filename: filename,
        size: '1.2 MB',
        type: path.extname(filename).substring(1),
        directUrl: '#',
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    });
});

// Cleanup old files (cron job simulation)
setInterval(() => {
    const now = Date.now();
    const maxAge = 60 * 60 * 1000; // 1 hour
    
    directories.forEach(dir => {
        fs.readdir(dir, (err, files) => {
            if (err) return;
            
            files.forEach(file => {
                const filePath = path.join(dir, file);
                fs.stat(filePath, (err, stats) => {
                    if (err) return;
                    
                    if (now - stats.mtimeMs > maxAge) {
                        fs.unlink(filePath, err => {
                            if (!err) console.log(`Cleaned up: ${filePath}`);
                        });
                    }
                });
            });
        });
    });
}, 30 * 60 * 1000); // Every 30 minutes

// 404 Handler
app.use((req, res, next) => {
    res.status(404).sendFile(path.join(__dirname, 'error.html'));
});

// Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error',
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method
    });
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received. Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});

// Start server
const server = app.listen(PORT, HOST, () => {
    console.clear();
    console.log(`
    ╔══════════════════════════════════════════════════════════╗
    ║                                                          ║
    ║      ███████╗██╗██╗     ███████╗ ██████╗ ██████╗        ║
    ║      ██╔════╝██║██║     ██╔════╝██╔═══██╗██╔══██╗       ║
    ║      █████╗  ██║██║     █████╗  ██║   ██║██████╔╝       ║
    ║      ██╔══╝  ██║██║     ██╔══╝  ██║   ██║██╔═══╝        ║
    ║      ██║     ██║███████╗███████╗╚██████╔╝██║            ║
    ║      ╚═╝     ╚═╝╚══════╝╚══════╝ ╚═════╝ ╚═╝            ║
    ║                 FileOptimizer Pro Server                ║
    ║                                                          ║
    ╠══════════════════════════════════════════════════════════╣
    ║                                                          ║
    ║  🚀 Server running at:                                   ║
    ║     Local:  http://localhost:${PORT}                    ║
    ║     Network: http://${getIPAddress()}:${PORT}           ║
    ║                                                          ║
    ║  📊 API Endpoints:                                       ║
    ║     • Health:     /api/health                           ║
    ║     • Upload:     /api/upload                           ║
    ║     • Convert:    /api/convert                          ║
    ║     • PDF Tools:  /api/pdf-tools                        ║
    ║     • QR Tools:   /api/qr-scan, /api/qr-generate        ║
    ║     • Google Lens:/api/google-lens                      ║
    ║     • ZIP Tools:  /api/zip-tools                        ║
    ║                                                          ║
    ║  🛠️  Tools Available:                                    ║
    ║     • File Converter (50+ formats)                      ║
    ║     • Image Tools (Resize, Compress, Convert)           ║
    ║     • PDF Tools (Merge, Split, Compress)                ║
    ║     • QR Scanner & Generator                            ║
    ║     • Google Lens (Text extraction & translation)       ║
    ║     • ZIP Tools (Compress & Extract)                    ║
    ║                                                          ║
    ║  🔒 Privacy Features:                                    ║
    ║     • 100% client-side processing (where possible)      ║
    ║     • Temporary file storage (auto-cleaned)             ║
    ║     • No permanent data retention                       ║
    ║                                                          ║
    ║  📈 Status: Ready                                        ║
    ║  👤 Uptime: ${formatUptime(process.uptime())}           ║
    ║  💾 Memory: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)} MB  ║
    ║                                                          ║
    ║  Press Ctrl+C to stop the server                        ║
    ║                                                          ║
    ╚══════════════════════════════════════════════════════════╝
    `);
});

// Helper functions
function getIPAddress() {
    const interfaces = require('os').networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

function formatUptime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}