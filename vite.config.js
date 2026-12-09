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
    const body=[];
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
      end(payload=''){res.statusCode=this.statusCode;res.end(payload);}
    };
    req.query=queryFrom(req);
    if(req.method==='POST'){
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      try{req.body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}catch{req.body={};}
    }
    try{await handler(req,out);}catch(error){res.statusCode=500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'Server error'}));}
  };
}

function apiDevMiddleware(){
  return {
    name:'tripsphere-live-services',
    configureServer(server){
      server.middlewares.use('/api/trains',bridge(trainsHandler));
      server.middlewares.use('/api/route',bridge(routeHandler));
      server.middlewares.use('/api/events',bridge(eventsHandler));
      server.middlewares.use('/api/buses',bridge(busHandler));
      server.middlewares.use('/api/fuel',bridge(fuelHandler));
      server.middlewares.use('/api/tolls',bridge(tollHandler));
      server.middlewares.use('/api/flights',bridge(flightHandler));
      server.middlewares.use('/api/place-image',bridge(placeImageHandler));
    }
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
          if(!id.includes('node_modules')) return undefined;
          if(id.includes('@amcharts/amcharts5-geodata')) return 'vendor-geodata';
          if(id.includes('three') || id.includes('@react-three')) return 'vendor-three';
          if(id.includes('gsap') || id.includes('framer-motion') || id.includes('lenis')) return 'vendor-motion';
          if(id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          if(id.includes('lucide-react') || id.includes('sonner')) return 'vendor-ui';
          return undefined;
        }
      }
    }
  }
});
