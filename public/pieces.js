'use strict';
/* Piece selection and safe rendering. Custom photos are normalized locally. */
const Pieces=(()=>{
 const options=[['red','レッド','#e3534e'],['blue','ブルー','#327bd4'],['green','グリーン','#249b69'],['yellow','イエロー','#e8ad32'],['purple','パープル','#8865d1'],['pink','ピンク','#e675a9'],['bus','バス','#e29541'],['sport','スポーツ','#26a9a8']];
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const defaultAt=i=>options[i%options.length][0];
 function image(piece,index=0){
  if(typeof piece==='string'&&(/^\/api\/piece\/[A-Z2-9]{6}\/[a-f0-9]{32}$/.test(piece)||/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(piece)))return `<img class="piece-image" src="${escape(piece)}" alt="" draggable="false">`;
  const [id,,color]=options.find(o=>o[0]===piece)||options[index%options.length];
  const bus=id==='bus',sport=id==='sport';
  return `<svg class="piece-image" viewBox="0 0 72 72" aria-hidden="true"><ellipse cx="36" cy="59" rx="29" ry="7" fill="#18372a" opacity=".25"/><g stroke="#273640" stroke-width="2.5" stroke-linejoin="round"><rect x="10" y="22" width="10" height="16" rx="3" fill="#283642"/><rect x="52" y="22" width="10" height="16" rx="3" fill="#283642"/><rect x="10" y="46" width="10" height="15" rx="3" fill="#283642"/><rect x="52" y="46" width="10" height="15" rx="3" fill="#283642"/><path d="${bus?'M15 10Q15 6 21 6H51Q57 6 57 12V57Q57 64 50 64H22Q15 64 15 57Z':sport?'M25 8H47L57 25V55L49 64H23L15 55V25Z':'M23 10Q36 4 49 10L57 25V54Q57 64 46 64H26Q15 64 15 54V25Z'}" fill="${color}"/><path d="M23 20Q36 15 49 20L51 31H21Z" fill="#bde8f3"/><path d="M22 39H50V51Q36 56 22 51Z" fill="#8fc3d6"/><path d="M25 11Q36 7 47 11" fill="none" stroke="#fff" stroke-opacity=".65"/><path d="M21 15h7m16 0h7" stroke="#fff6bd" stroke-width="4" stroke-linecap="round"/><path d="M22 59h7m14 0h7" stroke="#ffb3a4" stroke-width="3" stroke-linecap="round"/></g>${sport?'<path d="M36 8v10m0 16v5m0 15v8" stroke="#fff" stroke-width="5"/>':''}</svg>`;
 }
 async function normalize(file){
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('PNG・JPG・WEBPの画像を選んでください。');
  if(file.size>12*1024*1024)throw Error('12MB以下の画像を選んでください。');
  const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>32000000)throw Error('画像の解像度が大きすぎます。');
   const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');const ratio=Math.min(128/img.naturalWidth,128/img.naturalHeight);const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;ctx.drawImage(img,(128-w)/2,(128-h)/2,w,h);const data=canvas.toDataURL('image/png');if(data.length>110000)throw Error('画像を圧縮できませんでした。別の画像を選んでください。');return data;
  }finally{URL.revokeObjectURL(url);}
 }
 return {options,defaultAt,image,normalize,escape};
})();
