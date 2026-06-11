const fs = require('fs');
const glob = require('glob');

const files = glob.sync('src/**/*.tsx');
files.forEach(f => {
  let c = fs.readFileSync(f, 'utf8');
  let newC = c.split('/`$spaceId/').join('/$spaceId/');
  
  if (newC !== c) {
    fs.writeFileSync(f, newC);
    console.log("Fixed backticks in", f);
  }
});
