#!/bin/bash

# run_casino.sh - Setup and Run Script

LOG_FILE="casino_activity.log"

echo "========================================" | tee -a $LOG_FILE
echo "Starting Casino Royale System" | tee -a $LOG_FILE
echo "Date: $(date)" | tee -a $LOG_FILE
echo "========================================" | tee -a $LOG_FILE

# Function to kill background processes on exit
cleanup() {
    echo "Shutting down..." | tee -a $LOG_FILE
    kill $SERVER_PID
    kill $CLIENT_PID
    exit
}

trap cleanup SIGINT

# Install dependencies if node_modules missing
if [ ! -d "server/node_modules" ]; then
    echo "Installing Server Dependencies..." | tee -a $LOG_FILE
    cd server && npm install && cd ..
fi

if [ ! -d "client/node_modules" ]; then
    echo "Installing Client Dependencies..." | tee -a $LOG_FILE
    cd client && npm install && cd ..
fi

# Start Server
echo "Starting Backend Server..." | tee -a $LOG_FILE
cd server
npm run dev 2>&1 | while read line; do echo "[SERVER] $line" | tee -a ../$LOG_FILE; done &
SERVER_PID=$!
cd ..

# Wait for server to be ready (dumb sleep)
sleep 2

# Start Client
echo "Starting Frontend Client..." | tee -a $LOG_FILE
cd client
npm run dev 2>&1 | while read line; do echo "[CLIENT_BUILD] $line" | tee -a ../$LOG_FILE; done &
CLIENT_PID=$!
cd ..

echo "System Running. Logs are being written to $LOG_FILE" | tee -a $LOG_FILE
echo "Press Ctrl+C to stop."

wait
