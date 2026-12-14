import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import trainsHandler from './api/trains.js';
import routeHandler from './api/route.js';
import eventsHandler from './api/events.js';
import busHandler from './api/buses.js';
import fuelHandler from './api/fuel.js';
import tollHandler from './api/tolls.js';
import flightHandler from './api/flights.js';
import placeImageHandler from './api/place-image.js';

function queryFrom(req){
  const url=new URL(req.url||'', 'http://localhost');
  return Object.fromEntries(url.searchParams.entries());
}
function bridge(handler){
  return async (req,res)=>{
    const out={
      statusCode:200,
      headers:{},
      status(code){this.statusCode=code;return this;},
      setHeader(k,v){this.headers[k]=v;},
      json(payload){
        res.statusCode=this.statusCode;
        res.setHeader('Content-Type','application/json; charset=utf-8');
        Object.entries(this.headers).forEach(([k,v])=>res.setHeader(k,v));
        res.end(JSON.stringify(payload));
      },
      end(payload=''){
        res.statusCode=this.statusCode;
        if(!res.headersSent){
          Object.entries(this.headers).forEach(([k,v])=>res.setHeader(k,v));
        }
        res.end(payload);
      }
    };
    req.query=queryFrom(req);
    if(req.method==='POST'){
      const chunks=[];
      let totalBytes=0;
      for await (const chunk of req){
        totalBytes+=chunk.length;
        if(totalBytes>1048576){
          res.statusCode=413;
          res.setHeader('Content-Type','application/json');
          res.end(JSON.stringify({error:'Payload too large'}));
          return;
        }
        chunks.push(chunk);
      }
      try{req.body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}catch{req.body={};}
    }
    try{await handler(req,out);}catch(error){console.error('[vite api bridge]',error);res.statusCode=500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'Server error'}));}
  };
}

function attachApiRoutes(server){
  server.middlewares.use('/api/trains',bridge(trainsHandler));
  server.middlewares.use('/api/route',bridge(routeHandler));
  server.middlewares.use('/api/events',bridge(eventsHandler));
  server.middlewares.use('/api/buses',bridge(busHandler));
  server.middlewares.use('/api/fuel',bridge(fuelHandler));
  server.middlewares.use('/api/tolls',bridge(tollHandler));
  server.middlewares.use('/api/flights',bridge(flightHandler));
  server.middlewares.use('/api/place-image',bridge(placeImageHandler));
}

function apiDevMiddleware(){
  return {
    name:'tripsphere-live-services',
    configureServer: attachApiRoutes,
    configurePreviewServer: attachApiRoutes,
  };
}

export default defineConfig({
  plugins:[react(),apiDevMiddleware()],
  resolve:{alias:{'@':path.resolve(__dirname,'./src')}},
  build:{
    chunkSizeWarningLimit: 650,
    rollupOptions:{
      output:{
        manualChunks(id){
          if(!id) return undefined;
          const normalized = id.replace(/\\/g, '/');
          if(normalized.includes('preload-helper') || normalized.includes('commonjsHelpers') || normalized.includes('modulepreload-polyfill')) return 'vendor-react';
          if(!normalized.includes('/node_modules/')) return undefined;
          if(normalized.includes('/node_modules/@amcharts/amcharts5-geodata/')) return 'vendor-geodata';
          if(normalized.includes('/node_modules/three/') || normalized.includes('/node_modules/@react-three/fiber/')) return 'vendor-three';
          if(normalized.includes('/node_modules/gsap/') || normalized.includes('/node_modules/framer-motion/') || normalized.includes('/node_modules/lenis/')) return 'vendor-motion';
          if(normalized.includes('/node_modules/react-router') || normalized.includes('/node_modules/@remix-run/router/') || normalized.includes('/node_modules/react-dom/') || normalized.includes('/node_modules/react/') || normalized.includes('/node_modules/scheduler/')) return 'vendor-react';
          return undefined;
        }
      }
    }
  }
});
