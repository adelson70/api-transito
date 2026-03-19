const fs = require('fs')
const path = require('path')

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src)) {
    const srcPath = path.join(src, entry)
    const destPath = path.join(dest, entry)
    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath)
    } else if (entry.endsWith('.ejs')) {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

copyDir('src/views', 'dist/src/views')
console.log('Views copiadas para dist/src/views')
