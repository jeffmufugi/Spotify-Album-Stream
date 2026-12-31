// "jeff@gmail.com" is "j•••@gmail.com", so a glance or a screenshot doesn't give anyone away.
export const hideEmail = (email) => {
  const at = email?.lastIndexOf("@") ?? -1;
  return at < 1 ? "•••" : `${email[0]}•••${email.slice(at)}`;
};
