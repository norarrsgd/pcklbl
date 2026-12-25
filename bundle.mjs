import {readFileSync, writeFileSync} from 'node:fs'
const read = path => readFileSync('dist/'+path,'utf8')
// Inline production assets so file:// needs neither module requests nor fetch.
const html = read('index.html')
  .replace(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,path)=>
    '<script defer type="module">'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link [^>]*href="\/([^"]+\.css)"[^>]*>/,(_,path)=>'<style>'+read(path)+'</style>')
if (/<(?:script|link) [^>]*(?:src|href)="\//.test(html)) throw Error('External asset in release')
writeFileSync('dist/index.html',html)
