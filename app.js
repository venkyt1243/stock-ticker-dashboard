// Vercel entry point for the Express API.
// Local development continues to use server/index.js.
import express from 'express';
import app from './server/app.js';

// Keep the direct Express import visible to Vercel's framework detector.
void express;

export default app;
