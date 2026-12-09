// Serve a private test origin; concurrent repo edits must not hot-reload a timed video test.
import { createServer } from "vite";
const server=await createServer({cacheDir:".cache/han-validation/cinema-vite",server:{host:"127.0.0.1",port:43217,strictPort:true,hmr:false,watch:null}});
await server.listen();
