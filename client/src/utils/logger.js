import axios from 'axios';

const log = (event, details = {}) => {
    try {
        const timestamp = new Date().toISOString();
        // Log to browser console too
        console.log(`[${event}]`, details);
        
        // Send to server
        axios.post('http://localhost:3000/api/log', {
            event,
            details,
            timestamp
        });
    } catch (e) {
        console.error("Logging failed", e);
    }
};

export default {
    info: (msg, data) => log('INFO', { message: msg, ...data }),
    action: (action, data) => log('ACTION', { action, ...data }),
    page: (path) => log('PAGE_VIEW', { path }),
    game: (game, action, data) => log('GAME', { game, action, ...data }),
    error: (msg, error) => log('ERROR', { message: msg, error: error.toString() })
};
