/** Opens a chat with that phone; with `text`, the message comes already written. */
const whatsappUrl = (phone: string, text?: string): string => {
  const url = `https://wa.me/${phone.replace(/\D/g, '')}`;
  return text ? `${url}?text=${encodeURIComponent(text)}` : url;
};

export { whatsappUrl };
