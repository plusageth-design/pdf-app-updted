const fs = require('fs');
const glob = require('glob');

const files = glob.sync('src/**/*.tsx');
files.forEach(f => {
  let c = fs.readFileSync(f, 'utf8');
  // Fix the backticks introduced by powershell
  let newC = c.replace(/\/`\$spaceId\//g, '/$spaceId/');
  // Fix navigate({ to: '/dashboard' }) etc
  newC = newC.replace(/to:\s*["']\/(dashboard|library|notes|bookmarks|history|ai-chat)["']/g, 'to: "/$spaceId/$1", params: { spaceId: currentSpaceId || "default" }');
  
  if (newC !== c) {
    fs.writeFileSync(f, newC);
  }
});
