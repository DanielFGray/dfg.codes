/** The one place the contact address is written. */
export const EMAIL = "dfg@danielfgray.com";

/**
 * The Gravatar portrait. Gravatar keys an image by the SHA-256 of the account's address,
 * which is the personal inbox, not EMAIL (EMAIL only forwards to it). Append `?s=<pixels>`
 * for a size.
 */
export const AVATAR_URL =
  "https://gravatar.com/avatar/8b20da57d636dfc024ad2232a0aa341858a6a471f20d7fc4fe309d2c61c06d9e";

export const bio = [
  "I was born in the late 80s in the UK, my parents both worked aircraft industry, and in the mid-90s their jobs brought us to the US.",
  "I started learning web development towards the late ‘90s, writing HTML in Windows Notepad. I remember building my first web pages about my favorite Pokémon.",
  "I started becoming more interested in music and started learning drums and guitar around 11 years old, teaching myself to read guitar tabs and later drum notation after playing by ear for a few years.",
  "In my early teens I started experimenting with Visual Basic 6, Shockwave/Flash, and then later PHP.",
  "In my mid/late teens I started focusing more on learning about web standards that were being established like CSS and JavaScript.",
  "In 2011 I started using Linux, and found NodeJS soon after. I tried Angular and the MEAN stack for a little while, but shifted my focus to ReactJS in 2015.",
  "In 2018 I started to invest more time in learning PostgreSQL and have come to really enjoy the power of relational databases and the declarative nature of SQL.",
] as const;
