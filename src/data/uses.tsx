export type UsesItem = {
  name: string
  desc?: React.ReactNode
}

export type UsesGroup = { title: string; items: readonly UsesItem[] }

export const uses: readonly UsesGroup[] = [
  {
    title: 'Development tools',
    items: [
      {
        name: 'Linux',
        desc: "I picked up using Linux in 2011, Ubuntu 11.04 Natty Narwhal was my first distro, I then started the never ending quest of distro-hopping. I've spent at least a couple months using Ubuntu, Debian, Fedora, CentOS, Gentoo, NetBSD, OpenBSD, and Arch Linux.",
      },
      {
        name: 'NeoVim',
        desc: 'The modal style of editing was very interesting to me early in my experiences with Linux, after I rebooted my computer to exit it for the first time.',
      },
      {
        name: 'zsh',
        desc: "My favorite shell because it's extremely extensible but still [mostly] POSIX.",
      },
      {
        name: 'herdr',
        desc: 'The hackable control plane',
      },
    ],
  },
  {
    title: 'Computer hardware',
    items: [
      {
        name: '2019 13.3" Dell Latitude 5300 2-in-1, Intel® Core™ i7-8665U',
        desc: 'Mostly stays on my desk but sometimes comes with me to gigs to control my audio mixer',
      },
      {
        name: 'ZSA Moonlander',
        desc: 'The Moonlander is an amazing keyboard, I love being able to program custom layers of different key layouts and switch between them easily. The per-key LEDs are also really cool to highlight which keys are enabled and color coordinate their functionality. I was fortunate to buy this second-hand from a friend at half-price.',
      },
      {
        name: 'Cheap off-brand touchpad',
        desc: 'Something about using a touchpad with gestures makes me feel like a wizard with special powers. I really like feeling like a wizard with special powers.',
      },
    ],
  },
  {
    title: 'Musical equipment',
    items: [
      {
        name: '7-piece Pearl Masters BRX, Midnight Fade',
        desc: 'All the toms are "squared" sizes, 8x8", 10x10", 12x12", 14", 16", and 22x20" kick, sitting on a 3-pc Pearl ICON rack, with a Pearl Steve Ferrone Signature 14x6½" snare.',
      },
      {
        name: 'A mix of cymbals',
        desc: `Mostly Zildjian A/K Cymbals, and recently an 18" Saluda Earthworks crash. I'm still waiting on Meinl to send me a goodie bag.`,
      },
      {
        name: 'Pearl Demon-Drive pedals',
        desc: "I bought these because I wanted to learn how to play double-strokes with my feet, and I've loved playing with these pedals ever since.",
      },
      {
        name: 'Roland TM-2 module and RT-30K trigger',
        desc: 'I like to cheat at drums and use electronics to help improve clarity and consistency of my sound, especially when playing metal at over 200bpm. Plus it sounds like a machine gun. Double bass go brrrrrrrrrrrr.',
      },
      {
        name: 'Midas MR18 digital mixer/interface',
        desc: <>The workhorse of my audio rig</>,
      },
      {
        name: 'Zoom Q8 camera',
        desc: 'The built in microphones hold up pretty well, but it can also takes two more audio signals over XLR, and doubles as a webcam so  or stream other or mixes is a killer feature for a camera that and.',
      },
      {
        name: 'A mix of microphones',
        desc: "Currently I have a few Sennheisers e604s and some Audix D-series, I'm looking forward to expanding my collection.",
      },
      {
        name: 'Roland Octopad',
        desc: 'One summer I was hired to play by the pool at a fancy hotel in an enclosed tent that was not large enough to accommodate a full size drum set as well as a couple other musicians and their gear, so I got this thing.  me through the gig, as well as many other gigs at small clubs over the years, and been a great addition to my kit with all of the different sounds it has.',
      },
    ],
  },
]
