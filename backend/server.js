const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const simulationEngine = require('./simulation-engine');

// Initialisation de l'application Express
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  path: '/genetic/socket.io'
});

// Middleware
app.use(express.static(path.join(__dirname, '../frontend')));
// Bibliothèques servies localement plutôt que par un CDN
app.use('/vendor/chart.js', express.static(path.join(__dirname, '../node_modules/chart.js/dist')));
app.use('/vendor/socket.io', express.static(path.join(__dirname, '../node_modules/socket.io/client-dist')));

// Route principale
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Routes API supprimées - fonctionnalité de sauvegarde non requise

// Gestion des connexions Socket.IO
io.on('connection', (socket) => {
  console.log('Nouveau client connecté:', socket.id);

  let intervalId = null; // une seule simulation par client

  // Démarrer la simulation
  socket.on('start-simulation', (config) => {
    console.log('Démarrage de la simulation avec config:', config);
    
    clearInterval(intervalId);
    simulationEngine.togglePause(false);

    // Initialiser le moteur de simulation
    const simulation = simulationEngine.createSimulation(config);
    
    // Envoyer les mises à jour régulièrement
    intervalId = setInterval(() => {
      const state = simulationEngine.updateSimulation(simulation);
      socket.emit('simulation-update', state);
      
      // Arrêter si la simulation est terminée
      if (state.isFinished) {
        clearInterval(intervalId);
      }
    }, 100); // Mise à jour 10 fois par seconde
  });
  
  // Pause/Reprise de la simulation
  socket.on('toggle-pause', (isPaused) => {
    simulationEngine.togglePause(isPaused);
  });
  
  // Ajustement de la vitesse de simulation
  socket.on('set-speed', (speed) => {
    simulationEngine.setSimulationSpeed(speed);
  });
  
  socket.on('disconnect', () => {
    clearInterval(intervalId);
    console.log('Client déconnecté');
  });
});

// Envoyer un heartbeat toutes les 30 secondes pour maintenir les connexions actives
setInterval(() => {
  io.emit('heartbeat', { timestamp: Date.now() });
}, 30000);

// Démarrage du serveur
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
server.listen(PORT, HOST, () => {
  console.log(`Serveur démarré sur ${HOST}:${PORT}`);
});
