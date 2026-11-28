// Encode on the administrator's device; no native image libraries on Workers.
export async function optimizeCover(file:File,thumbnail=false):Promise<File>{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size<1 || file.size>20*1024*1024)throw new Error("Elegí una imagen JPG, PNG o WebP de hasta 20 MB.");
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    if(!img.naturalWidth || !img.naturalHeight || img.naturalWidth*img.naturalHeight>40_000_000)throw new Error("La imagen es demasiado grande. Reducí su resolución.");
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error("No se pudo preparar la imagen.");
    const scale=Math.min(1,(thumbnail?480:1200)/Math.max(img.naturalWidth,img.naturalHeight));
    let width=Math.max(1,Math.round(img.naturalWidth*scale)),height=Math.max(1,Math.round(img.naturalHeight*scale));
    for(let attempt=0;attempt<4;attempt++){
      canvas.width=width;canvas.height=height;
      ctx.drawImage(img,0,0,width,height);
      for(const quality of [0.86,0.78,0.68]){
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",quality));
        if(!blob || blob.type!=="image/webp")throw new Error("Este navegador no permite optimizar a WebP. Probá con Chrome, Safari o Firefox actualizado.");
        if(blob.size<=(thumbnail?100:250)*1024)return new File([blob],thumbnail?"premio.webp":"portada.webp",{type:"image/webp"});
      }
      width=Math.max(1,Math.round(width*0.8));height=Math.max(1,Math.round(height*0.8));
    }
    throw new Error("No se pudo reducir la imagen. Probá con una foto más simple.");
  }finally{URL.revokeObjectURL(url);}
}

