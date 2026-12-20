export function normalizeDescription(text='',price=null) {
  const amount=price==null||price===''?null:Number(price);
  return String(text).split(/\r?\n/).filter(line=>{
    if(amount==null||!Number.isFinite(amount))return true;
    const match=line.trim().match(/^(?:цена\s*[:—-]?\s*)?(\d[\d\s.,]*)(?:\s*(?:₽|руб\.?|rub))?$/i);
    if(!match)return true;
    const number=match[1].replace(/\s/g,'');
    return ![Number(number.replace(',','.')),Number(number.replace(/[.,]/g,''))].includes(amount);
  }).map(line=>line.trimEnd()).join('\n').replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,'\n\n').trim();
}
