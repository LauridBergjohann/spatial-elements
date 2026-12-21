import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

// The compact preview keeps first, middle and last. Page numbers refer to
// PDF sheets, not the step printed on the sheet (some contain several).
const choices = {
  'item-workstation': ['Ergonomic Workstation', 1, 2, 5, 9, 14, 19, 23],
  'police-car-micro': ['Police Car Micro', 1, 4, 8, 13, 15, 17, 20],
  'police-car-medi': ['Police Car Medi', 1, 8, 14, 21, 25, 31, 36],
  'police-car-maxi': ['Police Car Maxi', 1, 8, 14, 19, 24, 30, 40]
};
const target = 'apps/website/src/lib/showcase/documents.json';
const documents = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')) : {};
const filter = process.argv[2];
if (filter && !Object.hasOwn(choices,filter)) throw Error('Unknown document ' + filter);
const root = 'apps/website/static';
mkdirSync(root+'/assets/assembly/previews',{recursive:true});
for (const [id,[title,...numbers]] of Object.entries(choices)) {
  if (filter && filter!==id) continue;
  const href = '/assets/assembly/'+id+'.pdf';
  const info = execFileSync('pdfinfo',[root+href],{encoding:'utf8'});
  const count = Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
  if (!(count >= numbers.at(-1))) throw Error('Check selection for '+id);
  const pages = [];
  for (const number of numbers) {
    const src = '/assets/assembly/previews/'+id+'-'+number+'.webp';
    const png = execFileSync('pdftoppm',['-f',number,'-l',number,'-singlefile','-scale-to','1300','-png',root+href],{maxBuffer:12e6});
    const {width,height,size} = await sharp(png).webp({quality:90,smartSubsample:true}).toFile(root+src);
    pages.push({src,width,height,number});
    console.log(id,number,width,height,size);
  }
  documents[id] = {title,href,count,pages};
}
writeFileSync(target, JSON.stringify(documents,null,2)+'\n');
