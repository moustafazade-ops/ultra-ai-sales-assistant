const { handbook } = require('./demo/assistant');
const fs = require('node:fs');
const text = handbook.map(section => section.title + '\n' + section.text).join('\n\n');
fs.writeFileSync('workflow/handbook.txt', text + '\n');
