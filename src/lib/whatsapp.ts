/** WhatsApp click-to-chat: abre el borrador; nunca envía el mensaje automáticamente. */
export function whatsappPhone(raw: string): string | null {
  const source=raw.trim();
  if (!source || /[^0-9+\s().-]/.test(source)) return null;
  let digits=source.replace(/\D/g,"");
  if (source.startsWith("00")) digits=digits.slice(2);
  // Argentina: celular local de 10 dígitos, con 0 de larga distancia y/o 15 local.
  // WhatsApp requiere 54 + 9 + código de área y número, sin el prefijo 15.
  if (digits.startsWith("54")) {
    let national=digits.slice(2);
    if (national.startsWith("9")) national=national.slice(1);
    if (national.startsWith("0")) national=national.slice(1);
    // Solo corregir el 15 cuando aparece después del código de área.
    for (const areaLength of [2,3,4]) {
      if (national.length===12 && national.slice(areaLength,areaLength+2)==="15") {
        national=national.slice(0,areaLength)+national.slice(areaLength+2);
        break;
      }
    }
    return national.length===10 && /^[1-9]\d{9}$/.test(national) ? "549"+national : null;
  }
  if (!source.startsWith("+") && !source.startsWith("00")) {
    if (digits.startsWith("0")) digits=digits.slice(1);
    if (digits.length===12) {
      for (const areaLength of [2,3,4]) {
        if (digits.slice(areaLength,areaLength+2)==="15") {
          digits=digits.slice(0,areaLength)+digits.slice(areaLength+2);
          break;
        }
      }
    }
    if (digits.length===10 && /^[1-9]\d{9}$/.test(digits)) return "549"+digits;
    // Los números sin indicativo de país no se interpretan como internacionales.
    return null;
  }
  // Los demás países se respetan tal como fueron registrados con + o 00.
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export function whatsappConfirmationUrl(input: {
  phone:string; buyer:string; raffle:string; numbers:number[]; ticketCount:number; amount:string;
  reservationUrl?:string; mode?:"draw"|"sale"; product?:string; pickupDetails?:string;
}):string|null {
  const phone=whatsappPhone(input.phone);
  if (!phone || !input.numbers.length) return null;
  const width=Math.max(3,String(input.ticketCount).length);
  const numbers=input.numbers.map(n=>String(n).padStart(width,"0")).join(" · ");
  const isSale=input.mode==="sale";
  const message=[
    "🏀 *Club de Amigos del Basket*",
    "",
    `¡Hola, ${input.buyer}!`,
    "",
    isSale?"Te confirmamos que tu compra fue acreditada y ya podés consultar los datos de retiro.":"Te confirmamos que tu pago fue acreditado correctamente.",
    `*${isSale?"Venta":"Bono"}:* ${input.raffle}`,
    ...(isSale?[`*Producto:* ${input.product||input.raffle}`]:[]),
    `*${isSale?"Números de pedido":"Números confirmados"}:* ${numbers}`,
    `*Importe recibido:* ${input.amount}`,
    ...(isSale?["", "*Dónde y cuándo retirar:*",input.pickupDetails||"Consultá al Club antes de retirar."]:[]),
    ...(input.reservationUrl?["", "*Consultá tu reserva:*",input.reservationUrl]:[]),
    "",
    "¡Muchas gracias por colaborar con nuestro Club!",
    isSale?"Conservá este mensaje y tus números de pedido para retirar lo comprado.":"Conservá este mensaje como constancia de tu participación."
  ].join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/** Mensaje que prepara el comprador para enviar comprobante y números al Club. */
export function whatsappPaymentReceiptUrl(input:{
  clubPhone:string; raffle:string; numbers:number[]; amount:string; reservationId:string;mode?:"draw"|"sale";product?:string;
}):string|null {
  const phone=whatsappPhone(input.clubPhone);
  if(!phone||!input.numbers.length)return null;
  const numbers=input.numbers.map(n=>String(n).padStart(3,"0")).join(" · ");
  const message=[
    "Hola, Club de Amigos del Basket.",
    "Realicé la transferencia correspondiente a mi reserva.",
    "",
    `*${input.mode==="sale"?"Venta":"Bono"}:* ${input.raffle}`,
    ...(input.mode==="sale"?[`*Producto:* ${input.product||input.raffle}`]:[]),
    `*${input.mode==="sale"?"Números de pedido":"Números seleccionados"}:* ${numbers}`,
    `*Importe:* ${input.amount}`,
    `*Reserva:* ${input.reservationId}`,
    "",
    "📎 *Adjunto el comprobante de transferencia en este chat.*"
  ].join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
