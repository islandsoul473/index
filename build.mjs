import fs from 'node:fs'
fs.writeFileSync('index.html',fs.readFileSync('public/index.html','utf8').replace(/(src|href)="(?!https:)([^"]+\.(?:js|webp|css))/g,'$1="public/$2'))
