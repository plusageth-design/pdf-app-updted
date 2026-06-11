const url = "https://ncert.nic.in/textbook/pdf/lemh204.pdf";

const proxyUrls = [
  `https://corsproxy.io/?${encodeURIComponent(url)}`,
  `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
  `https://cors-anywhere.herokuapp.com/${url}`,
  `https://thingproxy.freeboard.io/fetch/${url}`
];

async function test() {
  for (const proxy of proxyUrls) {
    try {
      console.log(`Testing: ${proxy}`);
      const res = await fetch(proxy, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
      });
      console.log(`Status: ${res.status}`);
      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        const len = res.headers.get("content-length") || "unknown";
        console.log(`Content-Type: ${contentType}, Content-Length: ${len}`);
        if (contentType.includes("pdf") || len > 1000) {
          console.log("-> SUCCESS!");
        } else {
          console.log("-> FAILED (not a PDF or too small)");
        }
      }
    } catch (e) {
      console.log(`-> ERROR: ${e.message}`);
    }
    console.log("-------------------");
  }
}

test();
