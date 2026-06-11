const url = 'https://ncert.nic.in/textbook/pdf/lemh2ps.pdf';
const proxies = [
  { name: 'codetabs', url: `https://api.codetabs.com/v1/proxy?quest=${url}` },
  { name: 'thingproxy', url: `https://thingproxy.freeboard.io/fetch/${url}` }
];

async function test() {
  for (const proxy of proxies) {
    try {
      console.log(`Testing ${proxy.name}...`);
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 6000);
      const start = Date.now();
      const res = await fetch(proxy.url, { 
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      clearTimeout(id);
      console.log(`  Status: ${res.status} ${res.statusText}`);
      console.log(`  Time: ${Date.now() - start}ms`);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        console.log(`  Bytes: ${buf.byteLength}`);
        console.log(`  Content-Type: ${res.headers.get('content-type')}`);
      }
    } catch (e) {
      console.error(`  Error: ${e.message}`);
    }
  }
}

test();
