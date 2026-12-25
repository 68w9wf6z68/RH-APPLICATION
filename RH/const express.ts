const express = require('express');
const cors = require('cors');

// Initialisation dyal l'application
const app = express();

// Configuration
app.use(cors()); // Bach nssta9blo requêtes mn l'interface (React)
app.use(express.json()); // Bach n9raw les données b format JSON

// Route test (Awel route dyalk)
app.get('/', (req, res) => {
    res.send('Serveur RH khdam mzyan 100%!');
});

// Lancement dyal le serveur
const PORT = 5000;
app.listen(PORT, () => {
    console.log(`Le serveur est lancé 3la l'port ${PORT}`);
});