export function whatsAppLink(phone: string, name: string, place: string): string {
  const digits = phone.replace(/\D/g, "");
  const text = encodeURIComponent(
    `Namaste ${name}, I found you on Paila and would like to ask about a guided tour around ${place}.`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}
