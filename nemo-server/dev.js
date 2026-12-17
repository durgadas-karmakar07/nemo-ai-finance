import app from './api/index.js';

const port = Number(process.env.PORT || 8787);
app.listen(port, '0.0.0.0', () => console.log(`nemo-server listening on http://0.0.0.0:${port}`));
