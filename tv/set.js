// TV: a 90s television on the left edge that plays YouTube videos.
// Each channel is [name, YouTube link]. The link can be a video, a playlist
// or a live stream: paste it exactly as copied from the browser. A video
// also needs its length listed in LENGTHS, below.
// The channels start playing (silent, out of sight) as soon as the page has
// loaded, so the set comes on at once: see "Getting ready" below.
(function () {
  // Like real 90s TV, the adverts come in breaks between the programmes, and
  // each channel has its own: toys, cereal and snacks between the cartoons;
  // soda, sneakers, video games and films between the music videos. A BREAK
  // in a list below plays the next few of the channel's adverts, in turn, so
  // one break differs from the next and the adverts come round again, the
  // way they did.
  var BREAK = 'BREAK';
  function withBreaks(adverts, size, list) {
    var out = [], next = 0;
    list.forEach(function (link) {
      if (link !== BREAK) { out.push(link); return; }
      for (var k = 0; k < size; k++) out.push(adverts[next++ % adverts.length]);
    });
    return out;
  }
  var KIDS_ADS = [
    'https://www.youtube.com/watch?v=G0LWsL9UfAw',
    'https://www.youtube.com/watch?v=KogaICRbn7c',
    'https://www.youtube.com/watch?v=CYFma2IDwak',
    'https://www.youtube.com/watch?v=H7KNcfrhyzw',
    'https://www.youtube.com/watch?v=8EI02Ijlcww',
    'https://www.youtube.com/watch?v=xQip9oKTRik',
    'https://www.youtube.com/watch?v=qHxPjNgleCA',
    'https://www.youtube.com/watch?v=G5maAwDkf9E',
    'https://www.youtube.com/watch?v=5myZofX55q8',
    'https://www.youtube.com/watch?v=O-5NIviSXV4',
    'https://www.youtube.com/watch?v=bzBhXz1bosk',
    'https://www.youtube.com/watch?v=sdMA9WLFm0I',
    'https://www.youtube.com/watch?v=OCy3hHCGpjA',
    'https://www.youtube.com/watch?v=t7LLUvUZCOU',
    'https://www.youtube.com/watch?v=ztPWE4EKvb8',
    'https://www.youtube.com/watch?v=q1eJ-I2CwHE',
    'https://www.youtube.com/watch?v=vwbc575sjoU',
    'https://www.youtube.com/watch?v=QtyjA_ko_YM',
    'https://www.youtube.com/watch?v=3Ga0aTzC8bo',
    'https://www.youtube.com/watch?v=7gnhlfNYs-I',
    'https://www.youtube.com/watch?v=y4DR1dOZXTU',
    'https://www.youtube.com/watch?v=yZmqQhP3U5A'
  ];
  var TEEN_ADS = [
    'https://www.youtube.com/watch?v=64t5qYItAIY',
    'https://www.youtube.com/watch?v=hObxaCAsQ7M',
    'https://www.youtube.com/watch?v=8mxM0nZwf2A',
    'https://www.youtube.com/watch?v=pebtf4q96cE',
    'https://www.youtube.com/watch?v=YLGw8C1vO90',
    'https://www.youtube.com/watch?v=J1c_3zBYkI4',
    'https://www.youtube.com/watch?v=VDwFD9tH93I',
    'https://www.youtube.com/watch?v=chdH1Lr8v-c',
    'https://www.youtube.com/watch?v=fdoVjrhJn8Y',
    'https://www.youtube.com/watch?v=R217aY_WfCQ',
    'https://www.youtube.com/watch?v=LiAxyinK8Hs',
    'https://www.youtube.com/watch?v=jPoM2o9kIBM',
    'https://www.youtube.com/watch?v=_H4WKpfyipY',
    'https://www.youtube.com/watch?v=H__444KDiiA',
    'https://www.youtube.com/watch?v=5irYDUHDI3c',
    'https://www.youtube.com/watch?v=QxafIhYFOr0',
    'https://www.youtube.com/watch?v=2JblWVGqvTY',
    'https://www.youtube.com/watch?v=nxuna944dls',
    'https://www.youtube.com/watch?v=Oq5N8mP7y3Y'
  ];
  // Each channel is a name and one YouTube link, or a list of links that play
  // one after another and go round again.
  var CHANNELS = [
    // ['Channel name', ['https://www.youtube.com/watch?v=...', 'https://...']],
    ['Liminal', [
      'https://www.youtube.com/watch?v=k1j2ouzXTUE',
      'https://www.youtube.com/watch?v=iSIP65HQ-iA',
      'https://www.youtube.com/watch?v=VLgu7kvmH3A',
      'https://www.youtube.com/watch?v=E_sadQXCuf0',
      'https://www.youtube.com/watch?v=DqjWFZN82_A',
      'https://www.youtube.com/watch?v=2NI9_0I3f-I',
      'https://www.youtube.com/watch?v=vPAsZe_T4Lo',
      'https://www.youtube.com/watch?v=isDAjb45xhw',
      'https://www.youtube.com/watch?v=Jli-cviuC2c',
      'https://www.youtube.com/watch?v=4V7Mt_TcFjM',
      'https://www.youtube.com/watch?v=WjkUiCYd-bM',
      'https://www.youtube.com/watch?v=w0PkUdrSUTI',
      'https://www.youtube.com/watch?v=3kUFNhXF9SU',
      'https://www.youtube.com/watch?v=Nlri-N9bt00',
      'https://www.youtube.com/watch?v=UeOEug19cXk',
      'https://www.youtube.com/watch?v=H4dGpz6cnHo',
      'https://www.youtube.com/watch?v=ErfNP8JylaY',
      'https://www.youtube.com/watch?v=rEzF0zLKI-Y',
      'https://www.youtube.com/watch?v=xconDALayoU',
      'https://www.youtube.com/watch?v=sA5PxGHqpTo',
      'https://www.youtube.com/watch?v=61UUM_8b1ms',
      'https://www.youtube.com/watch?v=ewZx0bnBb30',
      'https://www.youtube.com/watch?v=OpUF8-daa2Q',
      'https://www.youtube.com/watch?v=MB8_VWhxj8A',
      'https://www.youtube.com/watch?v=5Ey23IouApM',
      'https://www.youtube.com/watch?v=2P8IQdg07zM',
      'https://www.youtube.com/watch?v=9DYOG1RuJ4w',
      'https://www.youtube.com/watch?v=umG7wvl0jnY',
      'https://www.youtube.com/watch?v=oVyE4vt9OQ0',
      'https://www.youtube.com/watch?v=dJ7bfw2vR1Q',
      'https://www.youtube.com/watch?v=mt0FfwXzFhQ',
      'https://www.youtube.com/watch?v=EjY897CCu4g',
      'https://www.youtube.com/watch?v=Dy5tO4ldduI',
      'https://www.youtube.com/watch?v=xKTD_-Rsg-8',
      'https://www.youtube.com/watch?v=rOpMFe0uYEY',
      'https://www.youtube.com/watch?v=ATjwFQntE_Q',
      'https://www.youtube.com/watch?v=8qQGTAwLhbY',
      'https://www.youtube.com/watch?v=wWNMsZ44ooc',
      'https://www.youtube.com/watch?v=FvqK8yhTXVg'
    ]],
    // Music videos of the early 90s, each the video itself or the band on
    // TV at the time (never just the song over a still picture), and the
    // bubblegum pop of the late 90s: Toy-Box, Aqua, JamPack, Hit'n'Hide,
    // Smile, Cartoons and the Vengaboys
    ['Music', withBreaks(TEEN_ADS, 2, [
      'https://www.youtube.com/watch?v=vy2h_XDyNw0',
      'https://www.youtube.com/watch?v=6ePxSTSSg28',
      BREAK,
      'https://www.youtube.com/watch?v=E4TOXvLYc2w',
      'https://www.youtube.com/watch?v=XhzpxjuwZy0',
      BREAK,
      'https://www.youtube.com/watch?v=MhUUTvgjUFQ',
      'https://www.youtube.com/watch?v=BddgVkX_e70',
      BREAK,
      'https://www.youtube.com/watch?v=2IzV6tXK9Cw',
      'https://www.youtube.com/watch?v=i7iQbBbMAFE',
      BREAK,
      'https://www.youtube.com/watch?v=Bb-vkT6sXQQ',
      'https://www.youtube.com/watch?v=GLvohMXgcBo',
      BREAK,
      'https://www.youtube.com/watch?v=uAT3DcCjN3Y',
      'https://www.youtube.com/watch?v=-UE7tXDKIus',
      BREAK,
      'https://www.youtube.com/watch?v=JYIaWeVL1JM',
      'https://www.youtube.com/watch?v=fe2G4h13wiE',
      BREAK,
      'https://www.youtube.com/watch?v=bRMjNtYpNUo',
      'https://www.youtube.com/watch?v=aLodKOB00AU',
      BREAK,
      'https://www.youtube.com/watch?v=TI9R1fielLA',
      'https://www.youtube.com/watch?v=2C0sANgB9Qk',
      BREAK,
      'https://www.youtube.com/watch?v=8GliyDgAGQI',
      'https://www.youtube.com/watch?v=GZaNqLYSgOU',
      BREAK,
      'https://www.youtube.com/watch?v=CFTQD-NBBXw',
      'https://www.youtube.com/watch?v=GXCh9OhDiCI',
      BREAK,
      'https://www.youtube.com/watch?v=87mQ3ooKlJ4',
      'https://www.youtube.com/watch?v=3g1Tu2Ulrk0',
      BREAK,
      'https://www.youtube.com/watch?v=hgdw3BsUfFE',
      'https://www.youtube.com/watch?v=C0CJdqkd03E',
      BREAK,
      'https://www.youtube.com/watch?v=CD-E-LDc384',
      'https://www.youtube.com/watch?v=U8b88US-6ts',
      BREAK,
      'https://www.youtube.com/watch?v=V5UOC0C0x8Q',
      'https://www.youtube.com/watch?v=xgcwF86_HY4',
      BREAK,
      'https://www.youtube.com/watch?v=miuNXfJb8XE',
      'https://www.youtube.com/watch?v=1ut9spXrkDw',
      BREAK,
      'https://www.youtube.com/watch?v=XFkzRNyygfk',
      'https://www.youtube.com/watch?v=HDsCeC6f0zc',
      BREAK,
      'https://www.youtube.com/watch?v=AkFqg5wAuFk',
      'https://www.youtube.com/watch?v=QzcvRDWgRIE',
      BREAK,
      'https://www.youtube.com/watch?v=fxvkI9MTQw4',
      'https://www.youtube.com/watch?v=LTtdtURXKqc',
      BREAK,
      'https://www.youtube.com/watch?v=kkp885P2j_Q',
      'https://www.youtube.com/watch?v=HEXWRTEbj1I',
      BREAK,
      'https://www.youtube.com/watch?v=PKLETNBTGx8',
      'https://www.youtube.com/watch?v=ZmgNZHCoPWI',
      BREAK,
      'https://www.youtube.com/watch?v=Z_-JapMQUPQ',
      'https://www.youtube.com/watch?v=iPOmFUid3vA',
      BREAK,
      'https://www.youtube.com/watch?v=JcF7W5eloYM',
      'https://www.youtube.com/watch?v=IlDjEd8gAkI',
      BREAK,
      'https://www.youtube.com/watch?v=eHR8hEIiSN4',
      'https://www.youtube.com/watch?v=nwfCoKNI5hs',
      BREAK,
      'https://www.youtube.com/watch?v=sfCLt0kTd5E',
      'https://www.youtube.com/watch?v=oW0VovnyjPY',
      BREAK,
      'https://www.youtube.com/watch?v=2I15Z7WC1ec',
      'https://www.youtube.com/watch?v=MznHdJReoeo',
      BREAK,
      'https://www.youtube.com/watch?v=7WicSW6dr9E',
      'https://www.youtube.com/watch?v=1AJhgNDCz_A',
      BREAK,
      'https://www.youtube.com/watch?v=pkZbvV5Nzw0',
      'https://www.youtube.com/watch?v=6Zbi0XmGtMw',
      BREAK,
      'https://www.youtube.com/watch?v=d73tiBBzvFM',
      'https://www.youtube.com/watch?v=s-4xQjWXqLI',
      BREAK,
      'https://www.youtube.com/watch?v=Z_-trti0GfM',
      'https://www.youtube.com/watch?v=yOgpvwmgngk',
      BREAK,
      'https://www.youtube.com/watch?v=PAYM094qFco',
      'https://www.youtube.com/watch?v=G9pdTZL8Qjo',
      BREAK,
      'https://www.youtube.com/watch?v=-7Ya_PNW56Q',
      'https://www.youtube.com/watch?v=Yrch66gdjjk',
      BREAK,
      'https://www.youtube.com/watch?v=mI3D8WFYTjw',
      'https://www.youtube.com/watch?v=qDj27FAdr3w',
      BREAK,
      'https://www.youtube.com/watch?v=s8fb059JikE',
      'https://www.youtube.com/watch?v=XKvHgPHLlv4',
      BREAK,
      'https://www.youtube.com/watch?v=UbW01flj2-I',
      'https://www.youtube.com/watch?v=YpkJ6WBOA5M',
      BREAK,
      'https://www.youtube.com/watch?v=mK4hweZRU0k',
      'https://www.youtube.com/watch?v=LiDpMfEeo3Q',
      BREAK,
      'https://www.youtube.com/watch?v=rSv1AaktoJM',
      'https://www.youtube.com/watch?v=9RZ3I15K5vI',
      BREAK,
      'https://www.youtube.com/watch?v=LpZI8nR0HQc',
      'https://www.youtube.com/watch?v=QZNYyrbACLs',
      BREAK,
      'https://www.youtube.com/watch?v=DF1YKXqfURU',
      'https://www.youtube.com/watch?v=PtLylTF7yAE',
      BREAK,
      'https://www.youtube.com/watch?v=uuccepPeIXk',
      'https://www.youtube.com/watch?v=TTj5gZ3esso',
      BREAK,
      'https://www.youtube.com/watch?v=nOHeAOYj860',
      'https://www.youtube.com/watch?v=YxRGxnbY99w',
      BREAK,
      'https://www.youtube.com/watch?v=4rnafi2k1bg',
      'https://www.youtube.com/watch?v=-yNMiIpxKHI',
      BREAK,
      'https://www.youtube.com/watch?v=59n5dtj4YyU',
      'https://www.youtube.com/watch?v=qlti8Q-gU-Q',
      BREAK,
      'https://www.youtube.com/watch?v=Rzl3AB5tw-w',
      'https://www.youtube.com/watch?v=vfWRijbVO_k',
      BREAK,
      'https://www.youtube.com/watch?v=ucX9hVCQT_U',
      'https://www.youtube.com/watch?v=co97tb73H5k',
      BREAK,
      'https://www.youtube.com/watch?v=6s4KXiXVFAI',
      'https://www.youtube.com/watch?v=0csYYDUVnR8',
      BREAK,
      'https://www.youtube.com/watch?v=qy7LP5j-13E',
      'https://www.youtube.com/watch?v=vtTlr_AdGd0',
      BREAK,
      'https://www.youtube.com/watch?v=XTvwytroFRg',
      'https://www.youtube.com/watch?v=jc7r_B0ZWDY',
      BREAK,
      'https://www.youtube.com/watch?v=KATOWFFcFTU',
      'https://www.youtube.com/watch?v=i5PZQMwL7iE',
      BREAK,
      'https://www.youtube.com/watch?v=0QXsxsAoers',
      'https://www.youtube.com/watch?v=9e9NYiWGgao',
      'https://www.youtube.com/watch?v=Wuwfe3DRJzE',
      BREAK
    ])],
    ['Cartoons', withBreaks(KIDS_ADS, 3, [
      'https://www.youtube.com/watch?v=OSBtm2xN6Us',
      BREAK,
      'https://www.youtube.com/watch?v=8uOIu3_LSZ4',
      BREAK,
      'https://www.youtube.com/watch?v=UwiOP9wsA-U',
      'https://www.youtube.com/watch?v=8wWBbLzqkkw',
      'https://www.youtube.com/watch?v=1O48_Q7F3D4',
      BREAK,
      'https://www.youtube.com/watch?v=mpPqW9_9Qrs',
      BREAK,
      'https://www.youtube.com/watch?v=mkLOFaFkm6U',
      BREAK,
      'https://www.youtube.com/watch?v=_0WF9Ovpw-4',
      BREAK,
      'https://www.youtube.com/watch?v=zV7s4Dzq8wE',
      'https://www.youtube.com/watch?v=sYpobDoGYho',
      'https://www.youtube.com/watch?v=QwotU7qloiw',
      'https://www.youtube.com/watch?v=NotJABJld0M',
      BREAK,
      'https://www.youtube.com/watch?v=bkqVyfV9CHY',
      BREAK,
      'https://www.youtube.com/watch?v=KINV-aDKXck',
      BREAK,
      'https://www.youtube.com/watch?v=W7eJGV8QWps',
      BREAK,
      'https://www.youtube.com/watch?v=ejp4svchonk',
      'https://www.youtube.com/watch?v=81b7awOfDes',
      BREAK,
      'https://www.youtube.com/watch?v=5fIHsLYzR7w',
      BREAK,
      'https://www.youtube.com/watch?v=MUxzf7qw1J0',
      BREAK,
      'https://www.youtube.com/watch?v=Axn4mZhH2oQ',
      BREAK,
      'https://www.youtube.com/watch?v=40x3x1B7O_o',
      'https://www.youtube.com/watch?v=SEnrzuRlOcY',
      'https://www.youtube.com/watch?v=rHWHMlKZv3g',
      BREAK,
      'https://www.youtube.com/watch?v=giox38cLTvA',
      BREAK,
      'https://www.youtube.com/watch?v=X3eyk2VcB3o',
      BREAK,
      'https://www.youtube.com/watch?v=ZSMfferQSFE',
      BREAK,
      'https://www.youtube.com/watch?v=mDCirt_bo0g',
      BREAK,
      'https://www.youtube.com/watch?v=VJgNn_ZtwWo',
      BREAK,
      'https://www.youtube.com/watch?v=tHJUNueFjr8',
      BREAK,
      'https://www.youtube.com/watch?v=BJs2auMVm50',
      BREAK,
      'https://www.youtube.com/watch?v=BlbQnesGGFQ',
      BREAK,
      'https://www.youtube.com/watch?v=Nl1J7V-Jjhk',
      BREAK,
      'https://www.youtube.com/watch?v=80watsoeojI',
      BREAK
    ])],
    ['Trailers', [
      'https://www.youtube.com/watch?v=2ilzidi_J8Q',
      'https://www.youtube.com/watch?v=XcNQbkMQO68',
      'https://www.youtube.com/watch?v=rYqD1kvunVs',
      'https://www.youtube.com/watch?v=OXUzZg4jerc',
      'https://www.youtube.com/watch?v=XHQ9CPRfDsw',
      'https://www.youtube.com/watch?v=HNcy89RqF5Q',
      'https://www.youtube.com/watch?v=vEADPy6DYO0',
      'https://www.youtube.com/watch?v=pLe_1SheJms',
      'https://www.youtube.com/watch?v=m2cIQAAtFsk',
      'https://www.youtube.com/watch?v=FgBwAEROVSw',
      'https://www.youtube.com/watch?v=rJztRnDxdM8',
      'https://www.youtube.com/watch?v=BCBnw9j7qMk',
      'https://www.youtube.com/watch?v=7FlbnHrrLd8',
      'https://www.youtube.com/watch?v=1Iw7uDickx4',
      'https://www.youtube.com/watch?v=cmQDIne3CLo',
      'https://www.youtube.com/watch?v=cxFT8zYZ3dU',
      'https://www.youtube.com/watch?v=mPBBFRRvdVE',
      'https://www.youtube.com/watch?v=QQ578YDz-sQ',
      'https://www.youtube.com/watch?v=j8q2CH--O5w',
      'https://www.youtube.com/watch?v=q6jBTxE4GsM',
      'https://www.youtube.com/watch?v=C2_k8p3RQx4',
      'https://www.youtube.com/watch?v=VVoGFfW_lWI',
      'https://www.youtube.com/watch?v=J8Ygd0lpqVg',
      'https://www.youtube.com/watch?v=bAlHIbPvtcw',
      'https://www.youtube.com/watch?v=iKMpn9mTV_w',
      'https://www.youtube.com/watch?v=MhaVziFh1ws',
      'https://www.youtube.com/watch?v=FMJPwRWaZBI',
      'https://www.youtube.com/watch?v=lppU9HM2USI',
      'https://www.youtube.com/watch?v=5sa4RCIOf_o',
      'https://www.youtube.com/watch?v=wMFEWf28yEM',
      'https://www.youtube.com/watch?v=BXsj26KH4jk',
      'https://www.youtube.com/watch?v=-4rzqSsqaqA',
      'https://www.youtube.com/watch?v=Efm4as5zedI',
      'https://www.youtube.com/watch?v=tlrCeN81RK0',
      'https://www.youtube.com/watch?v=nqUVDojtiG4',
      'https://www.youtube.com/watch?v=yB1bLlguZVY',
      'https://www.youtube.com/watch?v=TBHIO60whNw',
      'https://www.youtube.com/watch?v=dQIdBfrF0Ik',
      'https://www.youtube.com/watch?v=oNh19R2-iTs',
      'https://www.youtube.com/watch?v=Tlzvh0cR9q4',
      'https://www.youtube.com/watch?v=7tZRqgSc7TQ',
      'https://www.youtube.com/watch?v=AdCp0qLqnCY',
      'https://www.youtube.com/watch?v=-nuo5QfemCE',
      'https://www.youtube.com/watch?v=ePH5cEL98d8',
      'https://www.youtube.com/watch?v=lcpCapjKT9I',
      'https://www.youtube.com/watch?v=kn8omp12ns8',
      'https://www.youtube.com/watch?v=oPXL4_eZ4-M',
      'https://www.youtube.com/watch?v=eb2-ojUuEQ8',
      'https://www.youtube.com/watch?v=BNyo-VEe-Kc',
      'https://www.youtube.com/watch?v=p2EZkRcw3LA',
      'https://www.youtube.com/watch?v=hj0FylH09zc',
      'https://www.youtube.com/watch?v=8uubih798tg',
      'https://www.youtube.com/watch?v=4nRkAUAXT_A',
      'https://www.youtube.com/watch?v=B5gVrNXyfB0',
      'https://www.youtube.com/watch?v=PeH_fzD5W8w',
      'https://www.youtube.com/watch?v=pFNl7YEAof0',
      'https://www.youtube.com/watch?v=CvHp7xJZ4_U',
      'https://www.youtube.com/watch?v=Mcap30hydUY'
    ]],
    // Adult Swim's breakcore one ("Memory System"), round and round
    ['Breakcore', 'https://www.youtube.com/watch?v=H1d_aEantvc'],
    // Whole episodes of the anime of the time, dubbed in English as they
    // aired: Pokémon from the start, Yu-Gi-Oh!, and Ronin Warriors and
    // Medabots four episodes at a go (all from the shows' own YouTube
    // channels), with Toonami's bumpers. Between them 90s video game adverts
    // (all in English) and the game shows of the time, with their own
    // commentary: Nick Arcade, Video Power, GamePro TV, GamesMaster, the 1994
    // Games World final and the 1990 Nintendo World Championships; and Age of
    // Empires II in a 1999 TV preview
    ['Anime & Games', [
      'https://www.youtube.com/watch?v=PnBCWz-sCyI',
      'https://www.youtube.com/watch?v=z3hMX65Khtg',
      'https://www.youtube.com/watch?v=HbwvnaNJVZ4',
      'https://www.youtube.com/watch?v=bun8tA_ksZw',
      'https://www.youtube.com/watch?v=Ku5U1L14zRQ',
      'https://www.youtube.com/watch?v=2ot9eV9DybI',
      'https://www.youtube.com/watch?v=3JHjd4bkKhw',
      'https://www.youtube.com/watch?v=LtsV2z89i8Y',
      'https://www.youtube.com/watch?v=9bwrOx7euY0',
      'https://www.youtube.com/watch?v=h6LFdBPjbf4',
      'https://www.youtube.com/watch?v=o_sWgRm8FXw',
      'https://www.youtube.com/watch?v=hmmPMGSSZS0',
      'https://www.youtube.com/watch?v=EQ3ZK2KHUvw',
      'https://www.youtube.com/watch?v=k7nsBoqJ6s8',
      'https://www.youtube.com/watch?v=YxUZELJjCyI',
      'https://www.youtube.com/watch?v=LrQjKw47Rsw',
      'https://www.youtube.com/watch?v=x7lbQf1zZ2A',
      'https://www.youtube.com/watch?v=mTi5EaocGaY',
      'https://www.youtube.com/watch?v=vQIepYIsAoY',
      'https://www.youtube.com/watch?v=I9UABrsF8rI',
      'https://www.youtube.com/watch?v=m9jayxQj6Ao',
      'https://www.youtube.com/watch?v=ObtS79k2NM4',
      'https://www.youtube.com/watch?v=YWmbUMStlGI',
      'https://www.youtube.com/watch?v=QIW4HMl81hw',
      'https://www.youtube.com/watch?v=Z_udnumDHw8',
      'https://www.youtube.com/watch?v=eb7e0v3fU34',
      'https://www.youtube.com/watch?v=jwAjPl1Q8Rk',
      'https://www.youtube.com/watch?v=fdeVZHl9akU',
      'https://www.youtube.com/watch?v=0MoDPDE1K5Q',
      'https://www.youtube.com/watch?v=sot-yu9dIZE',
      'https://www.youtube.com/watch?v=PEUL-1_zGWI',
      'https://www.youtube.com/watch?v=vET-iI33fLM',
      'https://www.youtube.com/watch?v=bmMObjpGRAQ',
      'https://www.youtube.com/watch?v=Up9jO2l2wqo',
      'https://www.youtube.com/watch?v=SbHL8-XkXMA',
      'https://www.youtube.com/watch?v=1uDQ8mTYUHQ',
      'https://www.youtube.com/watch?v=ZctpZTWsxic',
      'https://www.youtube.com/watch?v=COr4zRFX0Gw',
      'https://www.youtube.com/watch?v=iwhPkBHLdqE'
    ]],
    // The Weather Channel's local forecasts, with their smooth jazz, between
    // the news of the day (CNN Headline News, the evening news, Channel One)
    // and the daytime talk shows: Jenny Jones, Maury, Ricki Lake, Jerry
    // Springer, Sally Jessy Raphael
    ['Weather, News & Talk', [
      'https://www.youtube.com/watch?v=zDuYD2GvXf4',
      'https://www.youtube.com/watch?v=hsMj11fiDq0',
      'https://www.youtube.com/watch?v=zGJh8VnHZGw',
      'https://www.youtube.com/watch?v=J4me9DbDmv4',
      'https://www.youtube.com/watch?v=X2IMD8BwLK8',
      'https://www.youtube.com/watch?v=0vyImqK1Z0o',
      'https://www.youtube.com/watch?v=8sYP2Je444Y',
      'https://www.youtube.com/watch?v=x4I4FSs-HE8',
      'https://www.youtube.com/watch?v=jMFFxnjVmrY',
      'https://www.youtube.com/watch?v=gkasyzx8aH4',
      'https://www.youtube.com/watch?v=qszouBxXAeM',
      'https://www.youtube.com/watch?v=p-9RwNUuaYM',
      'https://www.youtube.com/watch?v=81aj0u0Q8QQ',
      'https://www.youtube.com/watch?v=TXNMvhjJQJ4',
      'https://www.youtube.com/watch?v=uPW9LfGUpe4',
      'https://www.youtube.com/watch?v=nyNvkrkw4yo',
      'https://www.youtube.com/watch?v=UXDaeyN3hOg',
      'https://www.youtube.com/watch?v=bYXGYf3uTrw',
      'https://www.youtube.com/watch?v=HRyCvpM7auo',
      'https://www.youtube.com/watch?v=V1zdaC14Ok0',
      'https://www.youtube.com/watch?v=90C7iI74sAs',
      'https://www.youtube.com/watch?v=_3kkCMGWjAo',
      'https://www.youtube.com/watch?v=aGRQPZzN7T8',
      'https://www.youtube.com/watch?v=zWkPntBywsE',
      'https://www.youtube.com/watch?v=ImJPF9IIJNQ',
      'https://www.youtube.com/watch?v=YZ-Bj-emSXY',
      'https://www.youtube.com/watch?v=mcwSFiUfliw',
      'https://www.youtube.com/watch?v=PaogWNWJEHo',
      'https://www.youtube.com/watch?v=PKEsVyVyhGk',
      'https://www.youtube.com/watch?v=fJXwerDHg18',
      'https://www.youtube.com/watch?v=HN89ZrnHFeM',
      'https://www.youtube.com/watch?v=fNI-eI6ELaQ',
      'https://www.youtube.com/watch?v=Ce8NoME3kR0',
      'https://www.youtube.com/watch?v=3lHLcaOvvfQ',
      'https://www.youtube.com/watch?v=qrYbGSVe-o8',
      'https://www.youtube.com/watch?v=UitL_LdUCpc'
    ]],
    // No station on this one, so it shows snow and hisses, like turning the
    // dial to an empty channel. (A channel with an empty list is always snow.)
    ['Snow', []]
  ];
  CHANNELS.forEach(function (c) { if (typeof c[1] === 'string') c[1] = [c[1]]; });
  // How long each video is, in seconds. Every channel's timetable is worked
  // out from these (see onNow), the same for every visitor, so every video
  // needs its length here: one that hasn't is left out.
  var LENGTHS = {
    'G0LWsL9UfAw': 30, 'KogaICRbn7c': 31, 'CYFma2IDwak': 31, 'H7KNcfrhyzw': 33, '8EI02Ijlcww': 33,
    'xQip9oKTRik': 31, 'qHxPjNgleCA': 30, 'G5maAwDkf9E': 31, '5myZofX55q8': 30, 'O-5NIviSXV4': 31,
    'bzBhXz1bosk': 31, 'sdMA9WLFm0I': 30, 'OCy3hHCGpjA': 30, 't7LLUvUZCOU': 31, 'ztPWE4EKvb8': 31,
    'q1eJ-I2CwHE': 37, 'vwbc575sjoU': 31, 'QtyjA_ko_YM': 30, '3Ga0aTzC8bo': 32, '7gnhlfNYs-I': 31,
    'y4DR1dOZXTU': 36, 'yZmqQhP3U5A': 30, '64t5qYItAIY': 30, 'hObxaCAsQ7M': 31, '8mxM0nZwf2A': 30,
    'pebtf4q96cE': 31, 'YLGw8C1vO90': 31, 'J1c_3zBYkI4': 31, 'VDwFD9tH93I': 31, 'chdH1Lr8v-c': 30,
    'fdoVjrhJn8Y': 31, 'R217aY_WfCQ': 32, 'LiAxyinK8Hs': 31, 'jPoM2o9kIBM': 30, '_H4WKpfyipY': 30,
    'H__444KDiiA': 30, '5irYDUHDI3c': 31, 'QxafIhYFOr0': 31, '2JblWVGqvTY': 30, 'nxuna944dls': 31,
    'Oq5N8mP7y3Y': 31, 'k1j2ouzXTUE': 3620, 'iSIP65HQ-iA': 2408, 'VLgu7kvmH3A': 1022, 'E_sadQXCuf0': 2161,
    'DqjWFZN82_A': 3380, '2NI9_0I3f-I': 1085, 'vPAsZe_T4Lo': 570, 'isDAjb45xhw': 1856, 'Jli-cviuC2c': 2330,
    '4V7Mt_TcFjM': 955, 'WjkUiCYd-bM': 515, 'w0PkUdrSUTI': 9864, '3kUFNhXF9SU': 3767, 'Nlri-N9bt00': 2081,
    'UeOEug19cXk': 1542, 'H4dGpz6cnHo': 554, 'ErfNP8JylaY': 3635, 'rEzF0zLKI-Y': 7095, 'xconDALayoU': 561,
    'sA5PxGHqpTo': 803, '61UUM_8b1ms': 2289, 'ewZx0bnBb30': 965, 'OpUF8-daa2Q': 464, 'MB8_VWhxj8A': 2675,
    '5Ey23IouApM': 491, '2P8IQdg07zM': 497, '9DYOG1RuJ4w': 245, 'umG7wvl0jnY': 2849,
    'oVyE4vt9OQ0': 674, 'dJ7bfw2vR1Q': 483, 'mt0FfwXzFhQ': 3601, 'EjY897CCu4g': 728, 'Dy5tO4ldduI': 651,
    'xKTD_-Rsg-8': 376, 'rOpMFe0uYEY': 2445, 'ATjwFQntE_Q': 1842, '8qQGTAwLhbY': 794, 'wWNMsZ44ooc': 2778,
    'FvqK8yhTXVg': 1648, 'XhzpxjuwZy0': 242, 'MhUUTvgjUFQ': 224, '2IzV6tXK9Cw': 259, 'i7iQbBbMAFE': 255,
    'GLvohMXgcBo': 268, 'uAT3DcCjN3Y': 240, '-UE7tXDKIus': 274, 'JYIaWeVL1JM': 222, 'fe2G4h13wiE': 229,
    'bRMjNtYpNUo': 283, '2C0sANgB9Qk': 202, '8GliyDgAGQI': 285, 'GZaNqLYSgOU': 180, 'CFTQD-NBBXw': 158,
    'GXCh9OhDiCI': 304, 'hgdw3BsUfFE': 274, 'CD-E-LDc384': 331, 'U8b88US-6ts': 235, 'V5UOC0C0x8Q': 261,
    'miuNXfJb8XE': 300, '1ut9spXrkDw': 245, 'XFkzRNyygfk': 237, 'AkFqg5wAuFk': 316, 'fxvkI9MTQw4': 224,
    'LTtdtURXKqc': 222, 'HEXWRTEbj1I': 241, 'PKLETNBTGx8': 239, 'Z_-JapMQUPQ': 274, 'iPOmFUid3vA': 221,
    'JcF7W5eloYM': 236, 'nwfCoKNI5hs': 223, 'sfCLt0kTd5E': 210, 'oW0VovnyjPY': 230, 'MznHdJReoeo': 203,
    'pkZbvV5Nzw0': 253, 'd73tiBBzvFM': 214, 'Z_-trti0GfM': 319, 'PAYM094qFco': 268, 'Yrch66gdjjk': 223,
    's8fb059JikE': 213, 'XKvHgPHLlv4': 241, 'UbW01flj2-I': 307, 'YpkJ6WBOA5M': 244, 'mK4hweZRU0k': 288,
    'LiDpMfEeo3Q': 293, 'uuccepPeIXk': 256, '4rnafi2k1bg': 196, '59n5dtj4YyU': 257, 'ucX9hVCQT_U': 215,
    '6s4KXiXVFAI': 186, 'vtTlr_AdGd0': 306, 'XTvwytroFRg': 552, 'KATOWFFcFTU': 290, '0QXsxsAoers': 167,
    'OSBtm2xN6Us': 1324, '8uOIu3_LSZ4': 1263, 'UwiOP9wsA-U': 70, '8wWBbLzqkkw': 179, '1O48_Q7F3D4': 533,
    'mpPqW9_9Qrs': 1297, 'mkLOFaFkm6U': 1321, '_0WF9Ovpw-4': 1370, 'zV7s4Dzq8wE': 175, 'sYpobDoGYho': 25,
    'QwotU7qloiw': 22, 'NotJABJld0M': 258, 'bkqVyfV9CHY': 1281, 'KINV-aDKXck': 1347, 'W7eJGV8QWps': 1174,
    'ejp4svchonk': 61, '81b7awOfDes': 394, '5fIHsLYzR7w': 1366, 'MUxzf7qw1J0': 1370, 'Axn4mZhH2oQ': 1265,
    '40x3x1B7O_o': 171, 'SEnrzuRlOcY': 625, 'rHWHMlKZv3g': 93, 'giox38cLTvA': 1232, 'X3eyk2VcB3o': 1278,
    'ZSMfferQSFE': 1256, 'mDCirt_bo0g': 1304, 'VJgNn_ZtwWo': 1416, 'tHJUNueFjr8': 1357, 'BJs2auMVm50': 708,
    'BlbQnesGGFQ': 1247, 'Nl1J7V-Jjhk': 718, '80watsoeojI': 1326, '2ilzidi_J8Q': 88, 'XcNQbkMQO68': 61,
    'rYqD1kvunVs': 79, 'OXUzZg4jerc': 184, 'XHQ9CPRfDsw': 152, 'HNcy89RqF5Q': 129, 'vEADPy6DYO0': 140,
    'pLe_1SheJms': 97, 'm2cIQAAtFsk': 99, 'FgBwAEROVSw': 106, 'rJztRnDxdM8': 107, 'BCBnw9j7qMk': 68,
    '7FlbnHrrLd8': 88, '1Iw7uDickx4': 32, 'cmQDIne3CLo': 136, 'cxFT8zYZ3dU': 145, 'mPBBFRRvdVE': 31,
    'QQ578YDz-sQ': 84, 'j8q2CH--O5w': 121, 'q6jBTxE4GsM': 175, 'C2_k8p3RQx4': 127, 'VVoGFfW_lWI': 118,
    'J8Ygd0lpqVg': 115, 'bAlHIbPvtcw': 64, 'iKMpn9mTV_w': 90, 'MhaVziFh1ws': 157, 'FMJPwRWaZBI': 88,
    'lppU9HM2USI': 80, '5sa4RCIOf_o': 17, 'wMFEWf28yEM': 163, 'BXsj26KH4jk': 123, '-4rzqSsqaqA': 107,
    'Efm4as5zedI': 99, 'tlrCeN81RK0': 169, 'nqUVDojtiG4': 32, 'yB1bLlguZVY': 95, 'TBHIO60whNw': 121,
    'dQIdBfrF0Ik': 125, 'oNh19R2-iTs': 59, 'Tlzvh0cR9q4': 116, '7tZRqgSc7TQ': 40, 'AdCp0qLqnCY': 87,
    '-nuo5QfemCE': 85, 'ePH5cEL98d8': 97, 'lcpCapjKT9I': 92, 'kn8omp12ns8': 116, 'oPXL4_eZ4-M': 144,
    'eb2-ojUuEQ8': 110, 'BNyo-VEe-Kc': 81, 'p2EZkRcw3LA': 126, 'hj0FylH09zc': 115, '8uubih798tg': 154,
    '4nRkAUAXT_A': 127, 'B5gVrNXyfB0': 172, 'PeH_fzD5W8w': 135, 'pFNl7YEAof0': 122, 'CvHp7xJZ4_U': 169,
    'Mcap30hydUY': 117, 'H1d_aEantvc': 1655, 'PnBCWz-sCyI': 61, 'z3hMX65Khtg': 1343, 'h6LFdBPjbf4': 1343,
    'ObtS79k2NM4': 1343, 'PEUL-1_zGWI': 1343, 'COr4zRFX0Gw': 1343, '2ot9eV9DybI': 1210, 'LrQjKw47Rsw': 5497,
    'jwAjPl1Q8Rk': 4990, 'HbwvnaNJVZ4': 62, 'bun8tA_ksZw': 31, '3JHjd4bkKhw': 886, '9bwrOx7euY0': 121,
    'o_sWgRm8FXw': 627, 'hmmPMGSSZS0': 193, 'k7nsBoqJ6s8': 30, 'YxUZELJjCyI': 31, 'sot-yu9dIZE': 61,
    'YWmbUMStlGI': 43, 'QIW4HMl81hw': 62, 'fdeVZHl9akU': 977, 'eb7e0v3fU34': 31, 'iwhPkBHLdqE': 61,
    'zDuYD2GvXf4': 31, 'hsMj11fiDq0': 181, 'zGJh8VnHZGw': 1441, 'J4me9DbDmv4': 181, '0vyImqK1Z0o': 544,
    '8sYP2Je444Y': 200, 'x4I4FSs-HE8': 190, 'jMFFxnjVmrY': 1749, 'qszouBxXAeM': 250, 'p-9RwNUuaYM': 1470,
    '81aj0u0Q8QQ': 597, 'uPW9LfGUpe4': 186, 'nyNvkrkw4yo': 180, 'UXDaeyN3hOg': 225, 'bYXGYf3uTrw': 789,
    'HRyCvpM7auo': 1636, '90C7iI74sAs': 196, '_3kkCMGWjAo': 193, 'aGRQPZzN7T8': 182, 'zWkPntBywsE': 2368,
    'YZ-Bj-emSXY': 488, 'mcwSFiUfliw': 1712, 'PaogWNWJEHo': 131, 'fJXwerDHg18': 131, 'HN89ZrnHFeM': 217,
    'fNI-eI6ELaQ': 2427, 'Ce8NoME3kR0': 62, 'qrYbGSVe-o8': 130, 'UitL_LdUCpc': 480, 'X2IMD8BwLK8': 2642,
    '3lHLcaOvvfQ': 3525, 'gkasyzx8aH4': 563, 'PKEsVyVyhGk': 2877, 'V1zdaC14Ok0': 2238, 'TXNMvhjJQJ4': 2421,
    'ImJPF9IIJNQ': 2580, 'vy2h_XDyNw0': 213, '6ePxSTSSg28': 255, 'E4TOXvLYc2w': 289, 'Bb-vkT6sXQQ': 315,
    'TI9R1fielLA': 211, '87mQ3ooKlJ4': 245, '3g1Tu2Ulrk0': 322, 'xgcwF86_HY4': 232, 'HDsCeC6f0zc': 221,
    'kkp885P2j_Q': 280, 'ZmgNZHCoPWI': 292, 'eHR8hEIiSN4': 206, '2I15Z7WC1ec': 239, '7WicSW6dr9E': 211,
    '1AJhgNDCz_A': 424, 'yOgpvwmgngk': 271, 'G9pdTZL8Qjo': 199, '-7Ya_PNW56Q': 207, 'mI3D8WFYTjw': 236,
    'rSv1AaktoJM': 252, 'LpZI8nR0HQc': 249, 'DF1YKXqfURU': 463, 'PtLylTF7yAE': 247, 'TTj5gZ3esso': 258,
    'nOHeAOYj860': 223, 'YxRGxnbY99w': 246, '-yNMiIpxKHI': 175, 'Rzl3AB5tw-w': 304, 'vfWRijbVO_k': 250,
    'co97tb73H5k': 226, '0csYYDUVnR8': 190, 'qy7LP5j-13E': 220, '9e9NYiWGgao': 325, 'i5PZQMwL7iE': 215,
    '9RZ3I15K5vI': 211, 's-4xQjWXqLI': 248, 'BddgVkX_e70': 231, 'aLodKOB00AU': 207, 'C0CJdqkd03E': 240,
    'QzcvRDWgRIE': 186, 'IlDjEd8gAkI': 192, '6Zbi0XmGtMw': 225, 'qDj27FAdr3w': 198, 'QZNYyrbACLs': 206,
    'qlti8Q-gU-Q': 212, 'jc7r_B0ZWDY': 223, 'Wuwfe3DRJzE': 236, 'Ku5U1L14zRQ': 1201, 'LtsV2z89i8Y': 1398, 'EQ3ZK2KHUvw': 1463,
    'm9jayxQj6Ao': 1679, 'Z_udnumDHw8': 2914, '0MoDPDE1K5Q': 1739, 'ZctpZTWsxic': 1617, 'vET-iI33fLM': 31,
    'bmMObjpGRAQ': 31, 'Up9jO2l2wqo': 61, 'SbHL8-XkXMA': 61, '1uDQ8mTYUHQ': 31, 'x7lbQf1zZ2A': 31,
    'mTi5EaocGaY': 31, 'vQIepYIsAoY': 31, 'I9UABrsF8rI': 31
  };
  // The videos made in the old, square-ish 4:3 shape. They fill the screen as
  // they are. Any other (16:9) video is shown as its real picture asks (see
  // PICTURE and fitOf): an old programme between black side bars fills the
  // screen with the part between them; a true widescreen one is shown whole,
  // with dark above and below.
  var SQUARE = [
    'G0LWsL9UfAw', 'KogaICRbn7c', 'CYFma2IDwak', 'H7KNcfrhyzw', '8EI02Ijlcww', 'xQip9oKTRik', 'qHxPjNgleCA',
    'G5maAwDkf9E', '5myZofX55q8', 'O-5NIviSXV4', 'bzBhXz1bosk', 'OCy3hHCGpjA', 't7LLUvUZCOU', 'ztPWE4EKvb8',
    'q1eJ-I2CwHE', 'vwbc575sjoU', '3Ga0aTzC8bo', '7gnhlfNYs-I', 'y4DR1dOZXTU', 'yZmqQhP3U5A', '64t5qYItAIY',
    'hObxaCAsQ7M', '8mxM0nZwf2A', 'pebtf4q96cE', 'YLGw8C1vO90', 'J1c_3zBYkI4', 'VDwFD9tH93I', 'chdH1Lr8v-c',
    'fdoVjrhJn8Y', 'R217aY_WfCQ', 'LiAxyinK8Hs', 'jPoM2o9kIBM', '_H4WKpfyipY', 'H__444KDiiA', '5irYDUHDI3c',
    'QxafIhYFOr0', '2JblWVGqvTY', 'nxuna944dls', 'VLgu7kvmH3A', '2NI9_0I3f-I', '3kUFNhXF9SU', 'UeOEug19cXk',
    'H4dGpz6cnHo', 'sA5PxGHqpTo', 'ewZx0bnBb30', '5Ey23IouApM', '9DYOG1RuJ4w', 'rOpMFe0uYEY', 'ATjwFQntE_Q',
    '2IzV6tXK9Cw', 'GLvohMXgcBo', 'fe2G4h13wiE', '2C0sANgB9Qk', '8GliyDgAGQI', 'GXCh9OhDiCI', 'CD-E-LDc384',
    '1ut9spXrkDw', 'LTtdtURXKqc', 'PKLETNBTGx8', 'Z_-JapMQUPQ', 'sfCLt0kTd5E', 'pkZbvV5Nzw0', 'd73tiBBzvFM',
    'PAYM094qFco', 'Yrch66gdjjk', 's8fb059JikE', 'XKvHgPHLlv4', 'YpkJ6WBOA5M', 'LiDpMfEeo3Q', '4rnafi2k1bg',
    '59n5dtj4YyU', 'ucX9hVCQT_U', 'XTvwytroFRg', 'KATOWFFcFTU', 'OSBtm2xN6Us', 'UwiOP9wsA-U', '8wWBbLzqkkw',
    'mkLOFaFkm6U', 'sYpobDoGYho', 'QwotU7qloiw', 'NotJABJld0M', 'bkqVyfV9CHY', 'KINV-aDKXck', 'ejp4svchonk',
    '81b7awOfDes', '5fIHsLYzR7w', 'MUxzf7qw1J0', 'Axn4mZhH2oQ', '40x3x1B7O_o', 'rHWHMlKZv3g', 'giox38cLTvA',
    'ZSMfferQSFE', 'mDCirt_bo0g', 'BJs2auMVm50', 'BlbQnesGGFQ', 'Nl1J7V-Jjhk', 'XcNQbkMQO68', 'rYqD1kvunVs',
    'FgBwAEROVSw', 'rJztRnDxdM8', '1Iw7uDickx4', 'cxFT8zYZ3dU', 'mPBBFRRvdVE', 'QQ578YDz-sQ', 'j8q2CH--O5w',
    'bAlHIbPvtcw', '5sa4RCIOf_o', 'wMFEWf28yEM', '-4rzqSsqaqA', 'nqUVDojtiG4', 'yB1bLlguZVY', 'Tlzvh0cR9q4',
    '7tZRqgSc7TQ', '-nuo5QfemCE', 'kn8omp12ns8', 'eb2-ojUuEQ8', 'p2EZkRcw3LA', 'hj0FylH09zc', '4nRkAUAXT_A',
    'B5gVrNXyfB0', 'PnBCWz-sCyI', 'HbwvnaNJVZ4', 'bun8tA_ksZw', '9bwrOx7euY0', 'o_sWgRm8FXw', 'k7nsBoqJ6s8',
    'YxUZELJjCyI', 'YWmbUMStlGI', 'QIW4HMl81hw', 'eb7e0v3fU34', 'zDuYD2GvXf4', 'hsMj11fiDq0', 'zGJh8VnHZGw',
    'J4me9DbDmv4', '0vyImqK1Z0o', 'x4I4FSs-HE8', 'jMFFxnjVmrY', 'qszouBxXAeM', 'p-9RwNUuaYM', '81aj0u0Q8QQ',
    'uPW9LfGUpe4', 'nyNvkrkw4yo', 'UXDaeyN3hOg', 'bYXGYf3uTrw', 'HRyCvpM7auo', '90C7iI74sAs', '_3kkCMGWjAo',
    'aGRQPZzN7T8', 'zWkPntBywsE', 'YZ-Bj-emSXY', 'mcwSFiUfliw', 'PaogWNWJEHo', 'fJXwerDHg18', 'fNI-eI6ELaQ',
    'Ce8NoME3kR0', 'qrYbGSVe-o8', 'UitL_LdUCpc', 'hmmPMGSSZS0', '2ot9eV9DybI', 'X2IMD8BwLK8', '3lHLcaOvvfQ',
    'V1zdaC14Ok0', 'ImJPF9IIJNQ', 'E4TOXvLYc2w', 'TI9R1fielLA', '87mQ3ooKlJ4', 'ZmgNZHCoPWI', '2I15Z7WC1ec',
    '7WicSW6dr9E', '1AJhgNDCz_A', 'LpZI8nR0HQc', 'TTj5gZ3esso', 'nOHeAOYj860', 'YxRGxnbY99w', 'Rzl3AB5tw-w',
    'vfWRijbVO_k', 'co97tb73H5k', 'i5PZQMwL7iE', '9RZ3I15K5vI', 's-4xQjWXqLI', 'aLodKOB00AU', 'QzcvRDWgRIE',
    'QZNYyrbACLs', 'jc7r_B0ZWDY', 'Ku5U1L14zRQ', 'EQ3ZK2KHUvw', 'm9jayxQj6Ao', '0MoDPDE1K5Q', 'ZctpZTWsxic',
    'vET-iI33fLM', 'Up9jO2l2wqo', '1uDQ8mTYUHQ', 'mTi5EaocGaY', 'vQIepYIsAoY', 'UbW01flj2-I'
  ];
  function videoId(link) {
    var id = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([\w-]{6,})/.exec(link || '');
    return id && id[1];
  }
  function shapeOf(link) { return SQUARE.indexOf(videoId(link)) >= 0 ? '4:3' : '16:9'; }
  // The videos with black bars of their own round the picture: a film or a
  // music video letterboxed in its frame, an old programme kept with its side
  // bars or a tape's black edges, a wider picture put in a 4:3 frame... Where
  // the real picture is in the frame YouTube shows, in hundredths across and
  // down: left, top, right, bottom. (Measured from the three frames YouTube
  // keeps of each video, a quarter, a half and three quarters of the way in.)
  var PICTURE = {
    'DF1YKXqfURU': [8.5, 0, 91, 100],
    'H4dGpz6cnHo': [0.4, 2.5, 100, 97.5], 'ewZx0bnBb30': [4.6, 0, 95.4, 99.4],
    '1ut9spXrkDw': [1, 5, 99.4, 86.1], '2I15Z7WC1ec': [0, 0, 98.3, 100], '4rnafi2k1bg': [0, 5.6, 100, 94.4],
    '5irYDUHDI3c': [2.5, 2.8, 97.5, 97.5], '6ePxSTSSg28': [19.2, 8.9, 80.8, 91.1],
    '7WicSW6dr9E': [0, 1.7, 100, 98.3], '8mxM0nZwf2A': [3.7, 0.8, 98.1, 100], 'Bb-vkT6sXQQ': [15, 0, 85, 100],
    'BddgVkX_e70': [0, 11.1, 100, 88.9], 'C0CJdqkd03E': [0, 12.2, 100, 87.8],
    'IlDjEd8gAkI': [0, 11.1, 100, 88.9], 'J1c_3zBYkI4': [0.8, 0, 98.3, 100],
    'LiAxyinK8Hs': [1.3, 0.3, 98.1, 100], 'PKLETNBTGx8': [0, 0.6, 100, 98.3],
    'QzcvRDWgRIE': [3.1, 0, 96.9, 100], 'Rzl3AB5tw-w': [0, 5.3, 98.8, 94.4],
    'TTj5gZ3esso': [0, 12.5, 100, 88.3], 'YLGw8C1vO90': [0.2, 0.3, 97.9, 99.2],
    'aLodKOB00AU': [0.6, 21.7, 99.2, 77.8], 'bRMjNtYpNUo': [15.4, 0, 85.4, 100],
    'd73tiBBzvFM': [0, 1.9, 100, 98.1], 'hObxaCAsQ7M': [5.4, 5.6, 92.7, 94.4],
    'jc7r_B0ZWDY': [0, 19.7, 99.2, 78.6], 'mI3D8WFYTjw': [0, 2.2, 100, 97.8],
    'oW0VovnyjPY': [13.1, 0, 86.3, 100], 'qlti8Q-gU-Q': [0, 8.9, 100, 91.1],
    'rSv1AaktoJM': [15.4, 0, 84.6, 100], 'uAT3DcCjN3Y': [0, 9.6, 99.8, 90.4],
    '1O48_Q7F3D4': [2.1, 1.1, 98.3, 97.4], '40x3x1B7O_o': [0, 5.6, 100, 94.4],
    '8EI02Ijlcww': [2.9, 12.5, 99.4, 87.5], '8wWBbLzqkkw': [0, 1.9, 100, 97.5],
    'OCy3hHCGpjA': [4.8, 5.6, 94.4, 94.4], 'X3eyk2VcB3o': [14.4, 0, 85.8, 100],
    'ZSMfferQSFE': [1.3, 0.8, 97.7, 100], 'bzBhXz1bosk': [5.6, 5.6, 100, 94.2],
    'giox38cLTvA': [3.1, 0, 96.9, 100], 'mDCirt_bo0g': [1, 0, 97.7, 98.1],
    'q1eJ-I2CwHE': [2.5, 2.8, 97.5, 97.5], 'qHxPjNgleCA': [0, 4.7, 100, 95.3],
    'rHWHMlKZv3g': [1.5, 0, 97.7, 100], 't7LLUvUZCOU': [5.6, 5.3, 95.8, 94.7],
    'y4DR1dOZXTU': [2.5, 2.8, 97.5, 97.5], '1Iw7uDickx4': [1, 5.6, 99.6, 94.2],
    '5sa4RCIOf_o': [12.5, 12.2, 87.5, 87.2], 'B5gVrNXyfB0': [1.7, 0, 99.2, 100],
    'BCBnw9j7qMk': [0.2, 9.3, 99, 90.7], 'C2_k8p3RQx4': [0, 1.9, 100, 98.1],
    'CvHp7xJZ4_U': [0, 13.3, 100, 87.8], 'HNcy89RqF5Q': [0, 1.9, 100, 98.1],
    'J8Ygd0lpqVg': [0, 1.9, 100, 98.1], 'OXUzZg4jerc': [0, 1.9, 100, 98.1], 'VVoGFfW_lWI': [15, 0, 85, 100],
    'bAlHIbPvtcw': [6.2, 5.6, 93.8, 94.4], 'dQIdBfrF0Ik': [0, 12.2, 100, 87.8],
    'hj0FylH09zc': [1.7, 0, 99.8, 100], 'j8q2CH--O5w': [1, 2.2, 98.8, 100],
    'kn8omp12ns8': [0, 16.1, 100, 84.2], 'm2cIQAAtFsk': [0, 11.9, 100, 88.1],
    'mPBBFRRvdVE': [1.7, 0, 99.2, 100], 'nqUVDojtiG4': [0.4, 5.6, 99.2, 94.4],
    'oPXL4_eZ4-M': [0, 11.5, 100, 88.9], 'pLe_1SheJms': [0, 13, 100, 86.7],
    'tlrCeN81RK0': [0.2, 1.9, 100, 97.4], '2ot9eV9DybI': [1.7, 1.1, 99.6, 98.9],
    'EQ3ZK2KHUvw': [1.3, 0, 97.9, 99.4], 'HbwvnaNJVZ4': [1, 1.9, 98.5, 98.1],
    'QIW4HMl81hw': [1.9, 0.3, 99.4, 100],
    'jwAjPl1Q8Rk': [21.2, 12.2, 78.7, 87.8], 'o_sWgRm8FXw': [1.9, 1.4, 97.9, 96.7],
    '0vyImqK1Z0o': [1.7, 1.4, 99.8, 100], 'HN89ZrnHFeM': [13.8, 0, 86.3, 100],
    'J4me9DbDmv4': [0, 5.6, 100, 99.2], 'PaogWNWJEHo': [0, 5.6, 100, 94.4], 'V1zdaC14Ok0': [11.3, 0, 89, 100],
    '_3kkCMGWjAo': [1.7, 1.4, 99.6, 100], 'aGRQPZzN7T8': [2.7, 0, 98.1, 100],
    'bYXGYf3uTrw': [0, 5.6, 100, 94.4], 'jMFFxnjVmrY': [1.3, 5.8, 99, 93.3], 'nyNvkrkw4yo': [4, 0, 98.5, 100],
    'p-9RwNUuaYM': [0.4, 5.6, 99.8, 94.4], 'uPW9LfGUpe4': [0, 0, 91, 83.1],
    'zWkPntBywsE': [3.3, 5.6, 98.1, 94.4], 'Wuwfe3DRJzE': [1.1, 0, 98.9, 98.3]
  };
  // How much of a widescreen picture the set shows, and which part: the shape
  // shown (1.33 fills the glass, the sides cut off; 1.56 cuts a little off
  // each side and leaves thin dark bands; 1.78 is all of a 16:9 picture) and
  // where across the picture the part shown is centred, in hundredths. Chosen
  // video by video from its frames: a 4:3 programme uploaded between side
  // bars fills the glass with the programme; a picture that keeps to its
  // middle loses a little of its sides, about the part that matters; anything
  // else, and every long widescreen show, is shown whole (no entry here).
  var VIEW = {
    'sdMA9WLFm0I': [1.56, 50], 'QtyjA_ko_YM': [1.33, 50], 'Oq5N8mP7y3Y': [1.33, 50], 'k1j2ouzXTUE': [1.33, 50], 'iSIP65HQ-iA': [1.33, 50],
    'vPAsZe_T4Lo': [1.33, 50], 'isDAjb45xhw': [1.33, 50], 'Jli-cviuC2c': [1.33, 50], '4V7Mt_TcFjM': [1.33, 50], 'Nlri-N9bt00': [1.33, 50],
    'rEzF0zLKI-Y': [1.33, 50], 'oVyE4vt9OQ0': [1.33, 43], 'dJ7bfw2vR1Q': [1.33, 50], 'xKTD_-Rsg-8': [1.33, 50], 'i7iQbBbMAFE': [1.33, 50],
    '-UE7tXDKIus': [1.33, 50], 'JYIaWeVL1JM': [1.33, 50], 'GZaNqLYSgOU': [1.56, 50], 'CFTQD-NBBXw': [1.33, 50], 'hgdw3BsUfFE': [1.33, 50],
    'U8b88US-6ts': [1.33, 50], 'V5UOC0C0x8Q': [1.33, 50], 'miuNXfJb8XE': [1.33, 50], 'XFkzRNyygfk': [1.33, 50], 'AkFqg5wAuFk': [1.33, 50],
    'fxvkI9MTQw4': [1.33, 50], 'HEXWRTEbj1I': [1.56, 44], 'iPOmFUid3vA': [1.33, 50], 'JcF7W5eloYM': [1.33, 50], 'nwfCoKNI5hs': [1.33, 50],
    'Z_-trti0GfM': [1.33, 50], 'mK4hweZRU0k': [1.56, 50], 'uuccepPeIXk': [1.33, 50], '6s4KXiXVFAI': [1.33, 50], 'vtTlr_AdGd0': [1.33, 50],
    '0QXsxsAoers': [1.33, 50], 'mpPqW9_9Qrs': [1.33, 50], 'zV7s4Dzq8wE': [1.33, 50], 'tHJUNueFjr8': [1.33, 50], '80watsoeojI': [1.33, 50],
    '2ilzidi_J8Q': [1.56, 50], 'XHQ9CPRfDsw': [1.56, 50], 'vEADPy6DYO0': [1.56, 50], 'm2cIQAAtFsk': [1.78, 41], 'BCBnw9j7qMk': [1.78, 42],
    '7FlbnHrrLd8': [1.33, 50], 'cmQDIne3CLo': [1.56, 50], 'q6jBTxE4GsM': [1.56, 50], 'MhaVziFh1ws': [1.56, 50], 'lppU9HM2USI': [1.56, 50],
    'BXsj26KH4jk': [1.56, 50], 'Efm4as5zedI': [1.33, 39], 'TBHIO60whNw': [1.33, 50], 'ePH5cEL98d8': [1.56, 50], 'lcpCapjKT9I': [1.56, 50],
    '8uubih798tg': [1.56, 50], 'PeH_fzD5W8w': [1.33, 50], 'pFNl7YEAof0': [1.33, 62], 'CvHp7xJZ4_U': [1.78, 39], 'z3hMX65Khtg': [1.33, 50],
    'h6LFdBPjbf4': [1.33, 50], 'ObtS79k2NM4': [1.33, 50], 'PEUL-1_zGWI': [1.33, 50], 'COr4zRFX0Gw': [1.33, 50], 'LrQjKw47Rsw': [1.33, 50],
    '3JHjd4bkKhw': [1.33, 50], 'fdeVZHl9akU': [1.33, 50], 'iwhPkBHLdqE': [1.33, 50], '8sYP2Je444Y': [1.33, 50], 'TXNMvhjJQJ4': [1.33, 50],
    'vy2h_XDyNw0': [1.33, 50], 'HDsCeC6f0zc': [1.56, 50], 'kkp885P2j_Q': [1.33, 50], 'eHR8hEIiSN4': [1.56, 50], 'yOgpvwmgngk': [1.33, 50],
    'G9pdTZL8Qjo': [1.56, 50], '-7Ya_PNW56Q': [1.33, 50], 'PtLylTF7yAE': [1.56, 50], '-yNMiIpxKHI': [1.56, 50], '0csYYDUVnR8': [1.56, 50],
    'qy7LP5j-13E': [1.33, 50], '9e9NYiWGgao': [1.33, 50], 'qDj27FAdr3w': [1.56, 50], 'LtsV2z89i8Y': [1.33, 50], 'Z_udnumDHw8': [1.33, 50],
    'bmMObjpGRAQ': [1.33, 50], 'SbHL8-XkXMA': [1.33, 50], 'x7lbQf1zZ2A': [1.33, 50], 'I9UABrsF8rI': [1.33, 50]
  };
  // Where a video's player sits behind the glass, in widths of the picture box
  // (.tv-picture, 1.18 times the glass): its frame w across, just as much as
  // its real picture needs to cover the glass and 1% past each edge, and moved
  // so that the real picture's middle is the glass's. So any bars of the
  // video's own are cut off. A widescreen picture isn't simply cut down to
  // the glass, though: VIEW says how much of it is shown and which part, and
  // without an entry it is shown whole, with dark above and below it, as a
  // square set showed one (see below). A picture almost
  // exactly 3:2 is an old 4:3 programme copied off tape and stretched out
  // wide, and one almost square a 4:3 one squeezed thin: those are put back
  // into shape instead (sx, how much the player is narrowed or widened).
  var GLASS_W = 1.02 / 1.18, GLASS_H = 0.75 * 1.02 / 1.18;
  function fitOf(link) {
    var id = videoId(link), wide = SQUARE.indexOf(id) >= 0 ? 4 / 3 : 16 / 9;
    var b = PICTURE[id] || [0, 0, 100, 100];
    var x0 = b[0] / 100, y0 = b[1] / 100, x1 = b[2] / 100, y1 = b[3] / 100;
    var shape = wide * (x1 - x0) / (y1 - y0);
    var sx = wide < 1.5 && (shape > 1.44 && shape < 1.58 || shape > 0.95 && shape < 1.12) ? 4 / 3 / shape : 1;
    // A picture about 4:3 fills the glass. A wider one is shown as a set of
    // the time showed widescreen: all of it across (up to 16:9: of a wider
    // film still, the sides past that are lost), with dark above and below.
    var seen = shape * sx;                               // (the picture's shape, once put right)
    var across = GLASS_W / sx / (x1 - x0), down = GLASS_H * wide / (y1 - y0);
    var view = VIEW[id] || [16 / 9, 50], show = Math.min(seen, view[0]);
    var w = seen < 1.45 ? Math.max(across, down) : Math.max(across, down * (4 / 3) / show);
    // (The part shown never runs past the picture's own edge.)
    var half = 0.5 / 1.18 / (sx * w), at = x0 + (x1 - x0) * (seen < 1.45 ? 50 : view[1]) / 100;
    at = half * 2 >= x1 - x0 ? (x0 + x1) / 2 : Math.max(x0 + half, Math.min(x1 - half, at));
    return { wide: wide, sx: sx, w: w,
      left: 0.5 - sx * w * at,                             // (its left edge)
      middle: 0.375 - w / wide * ((y0 + y1) / 2 - 0.5) };  // (its middle, down; the glass's is 0.375)
  }
  var box = document.getElementById('tv');
  if (!box) return;
  // On the TV's own page (tv/index.html) the set fills the page beside the
  // chat: always slid out, not docked to the edge, and its channel is told
  // to the chat (see announce).
  var app = document.documentElement.classList.contains('tv-app');
  var set = document.getElementById('tv-set');
  var hideButton = document.getElementById('tv-hide');
  var picture = set.querySelector('.tv-picture');
  var frameBox = document.getElementById('tv-frame');
  var osd = document.getElementById('tv-osd');
  var powerButton = document.getElementById('tv-power');
  var snow = document.getElementById('tv-static');
  var pen = snow.getContext('2d');
  // On the main page the set is put away (retired: hidden, and no channel
  // plays) until the glowing set in the corner is pressed (see out below).
  var retired = !app;
  box.hidden = retired;

  // How big each YouTube player really is. YouTube sends a video as sharp as
  // its player is big: 360 lines for any player under about 726 pixels
  // across, more above that, and on some phones it counts the screen's own
  // finer pixels. The TV's picture is small and soft, so each player is made
  // just under that size (in the screen's pixels, to be sure: a 16:9 frame
  // 700 across, any other no taller) and blown up k times to its place
  // behind the glass (see fitOf): far less to download, above all with the
  // channels kept ready out of sight, and it looks no different. But never
  // under 200 pixels across, the least YouTube allows (a 4:3 frame is 3/4
  // as wide as a 16:9 one as tall). The player is 3 times as tall as the
  // picture box, so YouTube's title bar, logo and buttons are far outside.
  function sizeFrame(frame) {
    var f = frame.tvFit, across = frameBox.clientWidth;
    if (!f || !across) return;
    var real = Math.max(700 / Math.max(1, window.devicePixelRatio || 1), 267);
    var k = Math.max(1, f.w / f.wide * 16 / 9 * across / real);
    var s = frame.style;
    s.left = (100 * f.left).toFixed(2) + '%';
    s.top = ((f.middle - 1.125) / 0.75 * 100).toFixed(2) + '%';
    s.width = (100 * f.w / k).toFixed(2) + '%';
    s.height = (300 / k).toFixed(2) + '%';
    s.transform = 'scale(' + (k * f.sx).toFixed(4) + ', ' + k.toFixed(4) + ')';
  }
  function fit(frame, link) {
    frame.setAttribute('data-shape', shapeOf(link));
    frame.tvFit = fitOf(link);
    sizeFrame(frame);
  }
  function sizePlayers() {
    var frames = frameBox.querySelectorAll('iframe');
    for (var i = 0; i < frames.length; i++) sizeFrame(frames[i]);
  }
  sizePlayers();
  window.addEventListener('resize', sizePlayers);
  if (window.ResizeObserver) new ResizeObserver(sizePlayers).observe(frameBox);

  var open = app || window.innerWidth >= 900, on = false, channel = 0, volume = 60, big = false, muted = false;
  var osdTimer = null, tuneTimer = null, offTimer = null;
  try {
    var wasOpen = localStorage.getItem('tvOpen');
    if (wasOpen && !app) open = wasOpen === 'yes';
    var ch = parseInt(localStorage.getItem('tvChannel'), 10);
    if (ch >= 0 && ch < CHANNELS.length) channel = ch;
    var v = parseInt(localStorage.getItem('tvVolume'), 10);
    if (v >= 0 && v <= 100) volume = v;
  } catch (e) {}

  // ---- The look of the tube. The snow is bent outwards like bulging glass
  // by an SVG filter; this paints the map that filter reads (red says how
  // far a point moves sideways, green up and down: more towards the
  // corners). A browser won't bend a video from another site that way, so
  // the video gets the bowed outline of the glass and the colours of the
  // tube but stays flat. (The bend is put on the snow alone: on the whole
  // picture it would also stop the zigzag of bad reception, see glitch().)
  // Safari gets the colours only.
  var tube = 'contrast(1.2) saturate(1.3) brightness(1.08)';
  var safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  function bend() {          // (made as the set is switched on: see power())
    try {
      var map = document.createElement('canvas');
      map.width = 320;
      map.height = 240;
      var ink = map.getContext('2d'), dots = ink.createImageData(320, 240);
      for (var y = 0; y < 240; y++) for (var x = 0; x < 320; x++) {
        var nx = (x + 0.5) / 160 - 1, ny = (y + 0.5) / 120 - 1, far = nx * nx + ny * ny, at = (y * 320 + x) * 4;
        dots.data[at] = 127.5 + 127.5 * nx * far / 2;
        dots.data[at + 1] = 127.5 + 127.5 * ny * far * 0.75 / 2;
        dots.data[at + 2] = 0;
        dots.data[at + 3] = 255;
      }
      ink.putImageData(dots, 0, 0);
      document.getElementById('tv-map').setAttribute('href', map.toDataURL());
      if (!safari) snow.style.filter = 'url(#tv-barrel)';
    } catch (e) {}
  }
  picture.style.setProperty('--crt', tube);
  // The scan lines and the red, green and blue stripes over the picture
  // (see .tv-glass::after) are sized in whole pixels of the screen. Sized
  // in the page's pixels, on a screen set to 125 or 150% (or a page zoomed
  // in or out) they fall between the screen's own and come out uneven: some
  // lines doubled, some fainter, some gaps wider. They are made a little
  // darker or lighter to suit, so the picture as a whole is just as dark,
  // and sized again whenever that changes (the window moved to another
  // screen, say).
  (function lines() {
    var ratio = window.devicePixelRatio || 1;
    var line = Math.max(1, Math.round(ratio)) / ratio;            // a line: a whole number of the screen's pixels
    var every = Math.max(2, Math.round(3 * ratio)) / ratio;       // a line and its gap: about 3 of the page's pixels
    box.style.setProperty('--scan-line', line + 'px');
    box.style.setProperty('--scan-every', every + 'px');
    box.style.setProperty('--scan-dark', Math.min(0.6, 0.1 * every / line).toFixed(3));
    box.style.setProperty('--stripe', line + 'px');
    if (!window.matchMedia) return;
    var now = window.matchMedia('(resolution: ' + ratio + 'dppx)');
    function changed() {
      if (now.removeEventListener) now.removeEventListener('change', changed); else now.removeListener(changed);
      lines();
    }
    if (now.addEventListener) now.addEventListener('change', changed); else now.addListener(changed);
  })();

  // ---- Sounds, all made in the browser: the hiss of an empty channel, and
  // the clunk, hum, boing, static and thin high whine of an old set switching on and off.
  var audio = null, hiss = null, hissGain = null, whine = null, whineGain = null;
  function sound() {
    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    try {
      if (!audio) audio = new Context();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { return null; }
    if (!on) restSoon();
    return audio;
  }
  // With the set off and every sound over, the sound engine rests. (Later
  // than any sound already under way could end: the rest of one cut short
  // here would be heard at the next switch-on.)
  var restTimer = 0;
  function restSoon() {
    clearTimeout(restTimer);
    restTimer = setTimeout(function () { if (!on && audio) audio.suspend(); }, 8000);
  }
  function noise(seconds) {
    var buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate), data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    var source = audio.createBufferSource();
    source.buffer = buffer;
    return source;
  }
  var longNoise = null;      // six seconds of hiss, made once (long enough that the ear can't pick out the loop)
  function hissing() {
    if (!longNoise) longNoise = noise(6).buffer;
    var source = audio.createBufferSource();
    source.buffer = longNoise;
    source.loop = true;
    return source;
  }
  function tone(type, from, to, seconds, loud, at) {    // one fading note that slides from one pitch to another (at: seconds from now)
    var now = audio.currentTime + (at || 0), osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + seconds);
    gain.gain.setValueAtTime(loud, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
  }
  function swell(seconds, loud) {                   // a soft hiss that comes and goes (poor reception)
    if (!sound() || !volume || !(loud > 0)) return;
    var now = audio.currentTime, burst = hissing(), soften = audio.createBiquadFilter(), gain = audio.createGain();
    soften.type = 'lowpass';
    soften.frequency.value = 4500;
    // (up quickly, held level, and away at the end: a steady hiss, not one that wavers)
    var rise = Math.min(0.12, seconds * 0.15), fall = Math.min(0.5, seconds * 0.3);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(loud * volume / 100, now + rise);
    gain.gain.setValueAtTime(loud * volume / 100, now + seconds - fall);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    burst.connect(soften);
    soften.connect(gain);
    gain.connect(audio.destination);
    burst.start(now, Math.random() * 5);
    burst.stop(now + seconds + 0.05);
  }
  // a short burst of noise, at seconds from now, shaped by a filter: a click, a knock, a tick
  function burst(at, seconds, type, pitch, loud) {
    var when = audio.currentTime + at, click = noise(seconds), shape = audio.createBiquadFilter(), gain = audio.createGain();
    shape.type = type;
    shape.frequency.value = pitch;
    gain.gain.setValueAtTime(loud, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
    click.connect(shape);
    shape.connect(gain);
    gain.connect(audio.destination);
    click.start(when);
  }
  // The power button of a big late set, as recorded from a real one: not
  // one bang but a little run of clicks over most of a second: the button
  // going in, a knock, a tick, the loud "clack" of the latch, and a last
  // bright tick as it comes back out.
  function click(at, loud, bright) {
    burst(at, 0.005, 'highpass', 3000, loud * (bright ? 1.4 : 0.7));
    burst(at, 0.035, 'bandpass', bright ? 2400 : 900, loud * 2.8);       // (loud: a click is over so soon it has to be)
    burst(at, 0.06, 'lowpass', 380, loud * (bright ? 0.6 : 1.8));
    if (!bright) tone('sine', 130, 130, 0.07, loud * 0.5, at);         // (the cabinet's knock under it)
  }
  // The button itself, copied from the recording, part by part: the cap
  // scraping in (a soft, rattly "shk", a tenth of a second long), a small
  // tick as it meets the switch, the "CLACK" of the latch going over (the
  // loud one: plastic ringing at a few fixed pitches, gone in a twentieth
  // of a second), and a thin bright tick as the cap springs back.
  function ring(at, pitch, q, seconds, loud) {      // a knock ringing at one pitch
    var when = audio.currentTime + at, hit = noise(0.004), shape = audio.createBiquadFilter(), gain = audio.createGain();
    shape.type = 'bandpass';
    shape.frequency.value = pitch;
    shape.Q.value = q;
    gain.gain.setValueAtTime(loud, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
    hit.connect(shape);
    shape.connect(gain);
    gain.connect(audio.destination);
    hit.start(when);
  }
  function clunk() {
    burst(0, 0.04, 'bandpass', 1500, 0.44);         // the scrape, in two rubs
    burst(0, 0.04, 'bandpass', 400, 0.44);
    burst(0.04, 0.06, 'bandpass', 1700, 0.72);
    burst(0.04, 0.06, 'bandpass', 350, 0.64);
    burst(0.1, 0.014, 'bandpass', 1450, 0.8);         // the tick
    burst(0.1, 0.01, 'highpass', 4700, 0.48);
    burst(0.17, 0.006, 'highpass', 2500, 0.8);         // the clack
    burst(0.17, 0.05, 'bandpass', 1500, 2);
    burst(0.17, 0.06, 'bandpass', 550, 2.4);
    burst(0.17, 0.07, 'lowpass', 300, 1.6);
    ring(0.17, 236, 12, 0.09, 16);
    ring(0.17, 551, 14, 0.07, 16);
    ring(0.17, 1528, 16, 0.05, 12);
    burst(0.3, 0.02, 'bandpass', 7500, 1.04);         // the bright tick
    burst(0.3, 0.018, 'bandpass', 4200, 0.52);
  }
  // The tube charging up, or letting go: little ticks and snaps of static on
  // the glass, count of them over seconds, from seconds from now.
  function crackle(from, seconds, count, loud) {
    for (var n = 0; n < count; n++) {
      burst(from + seconds * Math.pow(Math.random(), 0.8), 0.002 + Math.random() * 0.006, 'highpass',
        2500 + Math.random() * 3000, loud * (0.3 + Math.random() * 0.7));
    }
  }
  // A button on a 90s set: a small plastic click as it goes in and a softer
  // one as it comes back out. (The big "ka-chunk" belonged to older sets
  // with a dial.)
  function press() {
    if (!sound()) return;
    var now = audio.currentTime;
    [[0, 0.5], [0.08, 0.28]].forEach(function (c) {
      var click = noise(0.015), shape = audio.createBiquadFilter(), gain = audio.createGain();
      shape.type = 'bandpass';
      shape.frequency.value = 3000;
      shape.Q.value = 0.9;
      gain.gain.setValueAtTime(c[1], now + c[0]);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + c[0] + 0.015);
      click.connect(shape);
      shape.connect(gain);
      gain.connect(audio.destination);
      click.start(now + c[0]);
    });
  }
  // A cold set clearing its tube ("degaussing"), a second or so after the
  // button, as on the real thing: a relay snaps, and the coil round the
  // tube buzzes on the mains for two thirds of a second, a flat, hard
  // "BZZZT" (the mains hum's overtones, as measured from a real set:
  // loudest at 120, 240, 300 and 360), a little louder as it starts,
  // steady, then cut off. Then the high voltage coming up: a click with a
  // breath of hiss after it, and a softer one later.
  var DEGAUSS_AT = 0.8;
  function degauss(strength) {
    var now = audio.currentTime + DEGAUSS_AT, end = now + 0.68;
    var gain = audio.createGain(), rattle = audio.createOscillator(), shake = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.75 * strength, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.5 * strength, now + 0.09);
    gain.gain.setValueAtTime(0.5 * strength, end - 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    rattle.frequency.value = 17;                    // (not quite steady: the cabinet buzzing with it)
    shake.gain.value = 0.08 * strength;
    rattle.connect(shake);
    shake.connect(gain.gain);
    // each overtone: its pitch, and how loud beside the loudest
    [[60, 0.16], [120, 0.7], [180, 0.15], [240, 1], [300, 0.7], [360, 0.63], [420, 0.32], [540, 0.12], [660, 0.4], [720, 0.16], [1320, 0.06]].forEach(function (part) {
      var osc = audio.createOscillator(), level = audio.createGain();
      osc.frequency.value = part[0];
      level.gain.value = part[1] * 0.4;
      osc.connect(level);
      level.connect(gain);
      osc.start(now);
      osc.stop(end + 0.05);
    });
    gain.connect(audio.destination);
    rattle.start(now);
    rattle.stop(end + 0.05);
    click(DEGAUSS_AT - 0.012, 1.3 * strength);      // the relay: a hard "chunk" as the coil is thrown on
    tone('sine', 85, 85, 0.14, 1.1 * strength, DEGAUSS_AT - 0.012);
    burst(DEGAUSS_AT - 0.012, 0.09, 'lowpass', 700, 4 * strength);
    click(DEGAUSS_AT + 1.48, 0.5 * strength, true); // the high voltage
    burst(DEGAUSS_AT + 1.48, 0.3, 'highpass', 4500, 0.25 * strength);
    click(DEGAUSS_AT + 2.77, 0.3 * strength, true);
    burst(DEGAUSS_AT + 2.77, 0.12, 'highpass', 4500, 0.1 * strength);
  }
  // heat: how warm the tube still is (1: just switched off); away: seconds it was off
  // The whistle can be turned off (on the TV page: see tv/chat.js), and is remembered.
  function whineOff() { try { return localStorage.getItem('tvWhine') === 'off'; } catch (e) { return false; } }
  document.addEventListener('tv-whine', function (event) {
    try { localStorage.setItem('tvWhine', event.detail ? 'on' : 'off'); } catch (e) {}
    if (event.detail) { if (on && !whine) whineUp(0); return; }     // (turned back on with the set on: straight back, steady)
    whineStop();
  });
  // The thin whistle old sets make: one steady pitch from the moment it is
  // on (a little louder at first, over rise seconds), then stays, faint.
  // Only the first time the set comes on: after that (and when the whine is
  // switched back on) it is just the steady whistle, fading in.
  var whined = false;
  function whineUp(rise) {
    if (whineOff() || !sound()) return;
    whineStop();
    var now = audio.currentTime;
    whine = audio.createOscillator();
    whineGain = audio.createGain();
    if (whined || !rise) {
      whine.frequency.setValueAtTime(15625, now);
      whineGain.gain.setValueAtTime(0.0001, now);
      whineGain.gain.exponentialRampToValueAtTime(0.005, now + 0.4);
      whine.connect(whineGain);
      whineGain.connect(audio.destination);
      whine.start(now);
      return;
    }
    whined = true;
    now += 0.3;                                     // (once the switch has gone over)
    whine.frequency.setValueAtTime(15625, now);     // (the same pitch from the start, as the real thing: only its loudness settles)
    whineGain.gain.setValueAtTime(0.0001, now);
    whineGain.gain.exponentialRampToValueAtTime(0.012, now + 0.06);
    whineGain.gain.exponentialRampToValueAtTime(0.008, now + rise);
    whineGain.gain.exponentialRampToValueAtTime(0.005, now + rise + 1.5);
    whine.connect(whineGain);
    whineGain.connect(audio.destination);
    whine.start(now);
  }
  function whineStop() {                // at once, with no sound of its own
    if (!whine) return;
    try { whine.stop(); } catch (e) {}
    whine = null;
  }
  function powerSound(up, heat, away) {
    if (!sound()) return;
    var now = audio.currentTime;
    clunk();
    if (up) {
      // A set that has been off a while hums as it clears its tube; that part
      // has to cool down first, so straight off and on again it stays quiet.
      var cold = 1 - Math.exp(-away / 90);
      degauss(Math.max(0.75, cold));                // (every time: quieter only straight after switching off)
      // then the static as the tube charges, while the picture starts to glow
      crackle(DEGAUSS_AT + 0.8, 2, Math.round(2 + 6 * cold), 0.08);
      // The thin whistle old sets make: one steady pitch from the moment it is
      // going (quickly if it is still warm), then stays, very faint.
      // (still warm it climbs faster, but never too fast to be heard)
      whineUp(1.6 - 0.9 * heat);
      return;
    } else {
      crackle(0.05, 0.5, 4, 0.08);                  // (the charge letting go)
    }
    if (!up && whine) {                             // the whistle drops away
      whineGain.gain.cancelScheduledValues(now);
      whineGain.gain.setValueAtTime(0.03, now);
      whineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      whine.stop(now + 0.45);
      whine = null;
    }
  }
  function hissOn(yes) {
    if (hiss) { try { hiss.stop(); } catch (e) {} hiss = null; }
    if (!yes || !sound()) return;
    try {
      hiss = hissing();
      var soften = audio.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 5000;
      hissGain = audio.createGain();
      // while the set is still warming up, the hiss comes up with it
      var loudness = 0.12 * volume / 100, warming = Math.max(0, warmUntil - Date.now()) / 2000, now = audio.currentTime;
      hissGain.gain.setValueAtTime(warming ? 0.0001 : loudness, now);
      if (warming && loudness) hissGain.gain.exponentialRampToValueAtTime(loudness, now + warming);
      hiss.connect(soften);
      soften.connect(hissGain);
      hissGain.connect(audio.destination);
      hiss.start(0, Math.random() * 5);
    } catch (e) { hiss = null; }
  }

  // Channels behave like broadcasts: each one plays its list round and round,
  // every video in full, whether anyone is watching or not, and to the one
  // timetable for everybody. The timetable is worked out from the time alone:
  // every channel started its list at the same moment (EPOCH) and has gone
  // round it ever since, each video taking the time listed for it in
  // LENGTHS. So everyone, anywhere, sees the same moment of the same video
  // on each channel, and coming back later (TV off, another channel, page
  // shut, the computer asleep) finds whatever is on by then. (So every video
  // needs its length listed: one that isn't has no place in the timetable.)
  //
  // A device's clock can be wrong. The site's own server tells the time with
  // every answer, so the page asks it once, and a clock more than two
  // seconds out is put right for the TV.
  //
  // The players are kept to the timetable as they go: one that has fallen
  // behind (a slow connection, a computer that slept) is put back where the
  // timetable has it.
  var EPOCH = Date.UTC(2026, 0, 1);
  var clockOff = 0;          // milliseconds this device's clock is out by
  function clock() { return Date.now() + clockOff; }
  if (window.fetch) {
    var askedAt = Date.now();
    fetch('/', { method: 'HEAD', cache: 'no-store' }).then(function (answer) {
      var back = Date.now(), said = Date.parse(answer.headers.get('Date') || '');
      if (!(said > 0) || back - askedAt > 4000) return;   // (no time given, or too slow an answer to go by)
      var off = said + 500 - (askedAt + back) / 2;        // (it tells the time in whole seconds)
      if (Math.abs(off) > 2000) clockOff = off;
    }).catch(function () {});
  }
  try { localStorage.removeItem('tvPlaces2'); } catch (e) {}   // (where each device kept its own places before)
  var item = 0;              // which video of the channel's list is on
  function listed(link) { return LENGTHS[videoId(link)] || 0; }
  var learned = {};          // the lengths YouTube gives for videos not listed (for their ends only)
  function lengthOf(link) { return listed(link) || learned[link] || 0; }
  // A video's turn in the timetable: its length, less its tail. The last
  // second is where YouTube puts up its end screen, so every video is left a
  // second before its end. Some uploads carry an outro of their own after
  // the programme: a "subscribe" or "thanks for watching" card, the
  // uploader's logo, or just black (a programme's own credits are left in,
  // though: they are part of it). OUTRO gives,
  // for each of those, how many seconds before its end it is left (found
  // video by video from its last frames; a video without an outro has no
  // entry). The next comes on at the very moment the timetable says.
  var OUTRO = {
    'k1j2ouzXTUE': 12, 'iSIP65HQ-iA': 30, 'Nlri-N9bt00': 13, 'UeOEug19cXk': 11, 'ErfNP8JylaY': 6, 'sA5PxGHqpTo': 18,
    'MB8_VWhxj8A': 8, 'rOpMFe0uYEY': 15, 'ATjwFQntE_Q': 12, 'FvqK8yhTXVg': 9, 'mpPqW9_9Qrs': 4, 'mkLOFaFkm6U': 8,
    'W7eJGV8QWps': 5, 'SEnrzuRlOcY': 22, 'tHJUNueFjr8': 19, 'BlbQnesGGFQ': 8, 'Nl1J7V-Jjhk': 5, '80watsoeojI': 7,
    '3JHjd4bkKhw': 216, 'zGJh8VnHZGw': 12, '3lHLcaOvvfQ': 7, 'V1zdaC14Ok0': 9, 'TXNMvhjJQJ4': 6, 'ImJPF9IIJNQ': 16,
    '2NI9_0I3f-I': 15, 'vPAsZe_T4Lo': 10, 'WjkUiCYd-bM': 17, 'xconDALayoU': 18, 'OpUF8-daa2Q': 15, 'dJ7bfw2vR1Q': 9,
    'CD-E-LDc384': 11, 'zV7s4Dzq8wE': 12, 'XHQ9CPRfDsw': 11, '8uubih798tg': 11, 'CvHp7xJZ4_U': 9, 'HN89ZrnHFeM': 19,
    'gkasyzx8aH4': 8, 'rSv1AaktoJM': 8, 'BddgVkX_e70': 4, 'qlti8Q-gU-Q': 6
  };
  function tailOf(link, length) { return OUTRO[videoId(link)] || (length > 5 ? 1 : 0); }
  function turnOf(link) { var length = listed(link); return length - tailOf(link, length); }
  // How long video i of channel c, t seconds in, has left of its turn: by
  // the timetable, unless the video itself is about to run out (it can be a
  // little ahead), or the timetable has it elsewhere. (One not listed: until
  // just before the end of the length YouTube gives.)
  function leftOf(c, i, t) {
    var link = CHANNELS[c][1][i], turn = turnOf(link);
    if (!turn) { var length = lengthOf(link); return length > 5 ? length - tailOf(link, length) + 0.1 - t : Infinity; }
    var w = onNow(c);
    return w.i === i ? Math.min(turn - w.t, turn - t + 0.75) : turn - t;
  }
  // A video gone from YouTube keeps its place in the timetable (which has to
  // stay the same for everyone); while it would be on, the channel shows the
  // videos after it instead, in turn, from the start of its place.
  var gone = {};             // video: true
  function stand(c, at) {
    var links = CHANNELS[c][1], lap = 0;
    if (!gone[videoId(links[at.i])]) return at;
    links.forEach(function (link) { if (!gone[videoId(link)]) lap += turnOf(link); });
    if (!(lap > 0)) return at;                     // (all gone)
    var t = at.t % lap, k = at.i;
    for (var turns = 0; turns < links.length; turns++) {
      k = (k + 1) % links.length;
      var length = gone[videoId(links[k])] ? 0 : turnOf(links[k]);
      if (t < length) return { i: k, t: t };
      t -= length;
    }
    return at;
  }
  var plans = [];            // each channel's turns, worked out once (the lengths never change)
  function planOf(c) {
    if (!plans[c]) {
      var turns = CHANNELS[c][1].map(turnOf);
      plans[c] = { turns: turns, total: turns.reduce(function (a, b) { return a + b; }, 0) };
    }
    return plans[c];
  }
  // What is on a channel (this one unless another is given), now or at the
  // moment given: { i: video in the list, t: seconds in }
  function onNow(c, when) {
    if (c === undefined) c = channel;
    var turns = planOf(c).turns, total = planOf(c).total, k;
    if (!(total > 0)) return { i: 0, t: 0 };       // (nothing listed: a live stream, say)
    var t = (((when === undefined ? clock() : when) - EPOCH) / 1000) % total;
    if (t < 0) t += total;
    for (k = 0; k < turns.length; k++) {
      var length = turns[k];
      if (t < length) break;
      t -= length;
    }
    return stand(c, { i: k, t: t });
  }
  // The video after video i of channel c in its list (leaving out any gone).
  function following(c, i) {
    var links = CHANNELS[c][1];
    for (var turns = 1; turns <= links.length; turns++) {
      var k = (i + turns) % links.length;
      if (!gone[videoId(links[k])] && (listed(links[k]) || links.length === 1)) return k;
    }
    return (i + 1) % links.length;
  }
  // Is video i of channel c, t seconds in, where the timetable has it (to
  // within slack seconds)? Looked at a few seconds either side of now too,
  // so that one just begun, or about to end, counts.
  function inStep(c, i, t, slack) {
    if (!listed(CHANNELS[c][1][i])) return true;   // (no place in the timetable to keep to)
    for (var dt = -4; dt <= 4; dt += 2) {
      var w = onNow(c, clock() + dt * 1000);
      if (w.i === i && Math.abs(w.t - (t + dt)) < slack) return true;
    }
    return false;
  }

  // The player address for a pasted YouTube link (the no-cookie player).
  function address(link, from) {
    var list = /[?&]list=([\w-]+)/.exec(link);
    var video = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([\w-]{6,})/.exec(link);
    var base = 'https://www.youtube-nocookie.com/embed/';
    var options = 'autoplay=1&controls=0&disablekb=1&fs=0&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1';
    if (from > 2) options += '&start=' + Math.floor(from);
    // (a YouTube playlist moves on by itself; a channel's own list, even of
    // one video, goes round by the TV's doing: see standby below)
    if (video) return base + video[1] + '?' + options + (list ? '&list=' + list[1] : '');
    if (list) return base + 'videoseries?list=' + list[1] + '&' + options;
    return '';
  }

  // Green letters on the picture: the channel number top right, and sound
  // messages (low) in the middle at the bottom. (The tube draws them, so
  // while it is still warming up, their time on show waits: see lightUp.)
  var osdStays = false;
  function say(text, stay, low) {
    osd.classList.toggle('low', !!low);
    osd.textContent = text;
    osdStays = !!stay;
    clearTimeout(osdTimer);
    if (!stay && !(on && !box.classList.contains('lit'))) osdTimer = setTimeout(function () { osd.textContent = ''; }, 2500 + Math.max(0, warmUntil - Date.now()));
  }
  // Tuning in: while the channel on isn't showing yet (just flipped to,
  // and YouTube's button still clearing, or loading from nothing), the glass
  // shows snow and hisses, as an old set did until it locked on to a
  // station, rather than staying dark. Once the picture is clean it shows
  // through the snow, which thins out over it. (Not for a wait of under a third of a second,
  // nor while the set is still warming up, nor on the empty channel, which
  // has snow of its own.)
  var tuningSince = 0, tuneTick = 0;
  function watchTuning() { if (!tuneTick) tuneTick = setInterval(tuneCheck, 50); }   // (only while the set is on)
  function tuneCheck() {
    if (!on && !box.classList.contains('tuning')) {
      clearInterval(tuneTick);
      tuneTick = tuningSince = 0;
      return;
    }
    var waiting = on && box.classList.contains('lit') && !box.classList.contains('snow') && !!onAir &&
      !onAir.classList.contains('live') && !document.hidden;
    if (waiting) {
      if (!tuningSince) tuningSince = Date.now();
      if (Date.now() - tuningSince >= 300 && !box.classList.contains('tuning')) {
        // (flipped again while the snow was still clearing: it thickens back
        // up from where it had got to, rather than jumping, and keeps moving)
        thickFrom = box.classList.contains('tuned') ? thinning(performance.now()) : 1;
        thickAt = performance.now();
        clearTimeout(tunedTimer);
        box.classList.remove('tuned');
        box.classList.add('tuning');
        hissOn(true);
        grain(true);
      }
      return;
    }
    tuningSince = 0;
    if (!box.classList.contains('tuning')) return;
    box.classList.remove('tuning');
    if (box.classList.contains('snow')) return;
    if (!on) { hissOn(false); grain(false); return; }
    // The picture locks in: it is there at once, with the snow still over it,
    // mixed into it and moving, thinning out till only the picture is left
    // (see style.css); the hiss dies away with it.
    box.classList.add('tuned');
    tunedAt = performance.now();
    // (after a real wait in the snow, the thick bar rolls over the new
    // picture for a while; not after a moment's snow on a channel flip)
    if (tunedAt - thickAt > 1200) glitch(5, 0.6, true);
    if (hiss && hissGain && audio) {
      var at = audio.currentTime;
      hissGain.gain.cancelScheduledValues(at);
      hissGain.gain.setValueAtTime(Math.max(0.0001, hissGain.gain.value), at);
      hissGain.gain.exponentialRampToValueAtTime(0.0001, at + TUNE_IN / 1000);
    }
    clearTimeout(tunedTimer);
    tunedTimer = setTimeout(function () {
      box.classList.remove('tuned');
      if (!box.classList.contains('tuning') && !box.classList.contains('snow')) {
        hissOn(false);
        if (!box.classList.contains('glitch')) grain(false);   // (the bar still rolling keeps its snow moving: see glitch)
      }
    }, TUNE_IN + 100);
  }
  var TUNE_IN = 1400, tunedTimer = null;
  // (snow is still wanted while a channel tunes in, or its snow clears)
  function snowy() { return ['snow', 'tuning', 'tuned'].some(function (c) { return box.classList.contains(c); }); }
  function snowOn(yes) {                // "snow": the picture and hiss of an empty channel
    var was = snowy();
    box.classList.toggle('snow', yes);
    if (!yes && snowy()) return;        // a flip while tuning in: the snow keeps moving and hissing
    if (yes && was && hiss) { grain(true); return; }
    hissOn(yes);
    grain(yes);
    if (yes) lightUp();
  }
  // Real snow is fine and fast: each speck is a short streak along the scan
  // line (the signal can't change quicker than that), the lines differ a
  // little in brightness, and all of it changes 50 or 60 times a second. A
  // tall strip of it is made once; each frame shows a different piece of
  // the strip, which costs next to nothing and never seems to repeat.
  // As a station locks in, the snow doesn't dim: it breaks up. Fewer and
  // fewer specks are left, short gaps along the lines at first, through
  // which the picture shows, till only the picture is left. For that each
  // speck of the strip has a rank too (grey: its brightness): a frame
  // keeps only the specks ranked below how much snow is left (see thinning).
  var film = null, grey = null, rank = null, sheet = null, snowFrame = 0, lastSnow = 0;
  function makeFilm() {
    var width = snow.width;
    film = document.createElement('canvas');
    film.width = width;
    film.height = snow.height * 4;
    grey = new Uint8ClampedArray(width * film.height);
    rank = new Uint8ClampedArray(width * film.height);
    var ink = film.getContext('2d'), dots = ink.createImageData(width, film.height), data = dots.data;
    for (var y = 0; y < film.height; y++) {
      var line = (Math.random() + Math.random() - 1) * 14, streak = 0;
      var clear = Math.random() * 60 - 30, hold = 0, r = 0;   // (some lines clear sooner than others)
      for (var x = 0; x < width; x++) {
        streak = streak * 0.5 + Math.random() + Math.random() + Math.random() - 1.5;
        var at = (y * width + x) * 4;
        data[at] = data[at + 1] = data[at + 2] = grey[y * width + x] = 128 + line + streak * 120;   // (kept within 0-255 by the array)
        data[at + 3] = 255;
        if (hold-- <= 0) { r = Math.random() * 225 + 15 + clear; hold = Math.random() * 4 | 0; }   // (gaps a few dots long)
        rank[y * width + x] = r;
      }
    }
    ink.putImageData(dots, 0, 0);
  }
  // how much of the snow is left while the picture locks in (1: all of it):
  // it thins out unsteadily, the signal wavering on the way
  var THIN = [[0, 1], [0.14, 0.9], [0.22, 0.72], [0.28, 0.82], [0.4, 0.58], [0.47, 0.68], [0.6, 0.4], [0.66, 0.48], [0.8, 0.2], [0.88, 0.1], [1, 0]];
  var tunedAt = 0, thickFrom = 1, thickAt = 0;
  function thinning(now) {
    if (box.classList.contains('tuned')) {
      var k = (now - tunedAt) / TUNE_IN;
      if (k >= 1) return 0;
      for (var i = 1; i < THIN.length; i++) {
        if (k <= THIN[i][0]) { var a = THIN[i - 1], b = THIN[i]; return a[1] + (b[1] - a[1]) * (k - a[0]) / (b[0] - a[0]); }
      }
      return 0;
    }
    // (flipped again while it was clearing: it thickens back up quickly)
    var t = (now - thickAt) / 200;
    return t >= 1 ? 1 : thickFrom + (1 - thickFrom) * Math.max(0, t);
  }
  var BAR = 0.11;
  function barAt(time) { return 0.5 + 0.42 * Math.sin(time / 1250); }   // (up and down the glass, about every 8 seconds)
  function grain(yes) {                 // keep the snow moving (it only shows when the styles say so)
    cancelAnimationFrame(snowFrame);
    snowFrame = 0;
    if (!yes) return;
    if (!film) { makeFilm(); bend(); }
    lastSnow = 0;
    (function draw(time) {
      snowFrame = requestAnimationFrame(draw);
      if (time - lastSnow < 15) return;          // no more than about 60 times a second
      lastSnow = time;
      var w = snow.width, h = snow.height, x = Math.random() * w | 0, y = Math.random() * (film.height - h) | 0;
      // (bad reception alone, see glitch: no snow but what it brings)
      var alone = !snowy(), left = alone ? 0 : thinning(time);
      var fz = box.classList.contains('glitch') && !box.classList.contains('snow') && !box.classList.contains('tuning') ? fuzz : 0;
      // As a picture locks in, a thick bar of bad lines floats slowly up and
      // down over it: in it the noise is thicker and smeared along the
      // lines. (Where it is, in heights of the glass, and half how tall. See
      // barAt; the same bar goes on for a few seconds, tearing the picture:
      // see glitch. Plain snow, with no picture under it, has no bar.)
      var bars = alone || left >= 1 ? [] : [[barAt(time), BAR]];
      if (left >= 1) {
        pen.drawImage(film, x, y, w - x, h, 0, 0, w - x, h);
        if (x) pen.drawImage(film, 0, y, x, h, w - x, 0, x, h);
        return;
      }
      if (!sheet || sheet.width !== w) sheet = pen.createImageData(w, h);
      // The snow is noise added to the picture's own signal (the canvas is
      // blended into the picture then: style.css), not white and black
      // dots laid over it: bright specks lighten what's under them, dark
      // ones darken it, with a little stray colour, as a weak colour signal
      // has. As the station locks in the noise gets fainter as well as
      // sparser, so the picture comes up through it. Bad reception brings
      // its own: a light snow all over, thick along the tear, and a few
      // lines lost to it altogether.
      var out = sheet.data, cut = (0.3 + 0.7 * left) * 256, o = 0;
      var strength = 215 * Math.pow(left, 0.8), tint = Math.max(0.08 * left, 0.3 * fz);   // (the snow itself is all but grey)
      for (var yy = 0; yy < h; yy++) {
        var row = (y + yy) * w, rowCut = 0, rowA = 0, smear = 0;
        // (a bar passing: more of the line is lost to snow, in dashes, the
        // picture under it the fuzzier; it goes as the station locks in)
        for (var k = 0; k < bars.length; k++) {
          var off = (yy / h - bars[k][0]) / bars[k][1];
          if (off > -1 && off < 1 && Math.random() < 0.4 + 0.6 * (1 - Math.abs(off))) {
            var deep = (1 - Math.abs(off)) * Math.min(1, left * 1.7);
            rowA = Math.max(rowA, 235 * deep);
            rowCut = Math.max(rowCut, 256 * (0.25 + 0.6 * deep));
            smear = 3;
          }
        }
        if (fz) {
          var d = (yy / h - fuzzBand) / fuzzWide, band = Math.exp(-d * d / 2);
          if (Math.random() < 0.012 * fz) band = 1.4;
          rowA = 255 * Math.min(1, fz * (0.3 + 1.2 * band));
          rowCut = 256 * Math.min(1, fz * 0.45 + band * 0.7);
        }
        for (var xx = 0; xx < w; xx++, o += 4) {
          var i = row + (xx + x < w ? xx + x : xx + x - w);
          if (smear) i = row + (((xx >> smear) + x) % w);        // (pulled out along the line)
          var g = grey[i], c = (rank[i] - 128) * tint;
          out[o] = g + c;
          out[o + 1] = g - c * 0.5;
          out[o + 2] = g - c;
          out[o + 3] = Math.max(rank[i] < cut ? strength : 0, rank[i] < rowCut ? rowA : 0);
        }
      }
      pen.putImageData(sheet, 0, 0);
    })(performance.now());
  }
  function tell(command, value) {       // talk to the YouTube player on now
    var frame = onAir;
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: command, args: value === undefined ? [] : [].concat(value) }), '*');
    }
  }
  // The player says when the video is really running. The picture is only
  // shown while it is: YouTube puts up its own buttons, spinner and end
  // screen only when it isn't (before it starts, while it loads, paused, at
  // the end), so those are never seen. Until then the glass stays dark.
  var running = false;
  // A channel brought on that may have stopped meanwhile without saying so
  // waits, dark, till it is seen moving on (see bringOn): mustMove. The
  // video's clock as last heard, when it last moved on, and when the player
  // last said anything, or said it was playing.
  var mustMove = false, liveT = -Infinity, liveMovedAt = 0, heardAt = 0, aliveAt = 0;
  var playingSince = 0, hideTimer = null, tuning = false;
  var liveSince = 0;         // when the video on started playing (out of sight, maybe), if known
  // How long YouTube's own button and spinner may take to clear from a
  // player once it has started playing: a channel only just started (or
  // gone on again) waits this long, dark, before its picture is shown.
  // Usually it is gone in a second or so, but not on a computer short of
  // memory, or busy starting every channel at once (as just after the page
  // opens, or on coming back to it): there it can take a few seconds; and
  // on a touch screen YouTube keeps its buttons up for longer anyway.
  // (A second more than it seemed to need, since its button was still
  // caught clearing now and then.)
  var SETTLE = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 5000 : 4000;
  // For the first 20 seconds after the page opens, while every channel is
  // loading at once from nothing, two seconds longer still. (The set's
  // first switch-on usually falls in it: its warm-up just runs a little
  // longer.)
  var rushUntil = Date.now() + 20000;
  function settle() { return SETTLE + (Date.now() < rushUntil ? 2000 : 0); }
  var flipGlitch = false;    // this time the new channel comes in poorly for a moment (see step())
  function showPicture(frame) {
    if (lastState === 1 && !mustMove) {
      clearTimeout(hideTimer);
      hideTimer = null;
      if (!playingSince) playingSince = Date.now();
      // a channel that has just started (or gone on again) waits longer:
      // YouTube's big button takes a moment to fade (see SETTLE)
      if (!frame.classList.contains('live') && Date.now() - playingSince > (tuning ? settle() : 250)) {
        frame.classList.add('live');
        if (tuning) { tuning = false; comeIn(); }
        lightUp();                      // (a set still warming up lights now: see power)
      }
    } else {
      playingSince = 0;
      // Stopped, rather than just loading for a moment: YouTube's button is
      // up over it, so when it goes on again its picture waits for that to
      // clear, as a channel just tuned to does. (Stopped by the browser,
      // say, or the play/pause key on a keyboard or headphones.)
      if (lastState !== 3) tuning = true;
      // a moment's loading is allowed for before the picture goes dark
      if (!hideTimer) { note('picture hidden: player state ' + lastState); hideTimer = setTimeout(function () { hideTimer = null; frame.classList.remove('live'); }, lastState === 3 ? 300 : 0); }
    }
  }
  // For finding out why a picture was kept back: with "tvdebug" in the
  // page's address, the reasons are listed in a corner of the page.
  var debugBox = null;
  function note(text) {
    if (location.search.indexOf('tvdebug') < 0) return;
    if (!debugBox) {
      debugBox = document.createElement('pre');
      debugBox.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99999;margin:0;padding:6px;background:rgba(0,0,0,.85);color:#9f9;font:12px/1.35 monospace;max-width:96vw;white-space:pre-wrap;pointer-events:none';
      document.body.appendChild(debugBox);
    }
    var lines = debugBox.textContent ? debugBox.textContent.split('\n') : [];
    lines.push(new Date().toTimeString().slice(3, 8) + ' ' + text);
    debugBox.textContent = lines.slice(-12).join('\n');
  }
  var wobbleTimer = 0;
  function comeIn() {                   // the picture of a channel just flipped to is up
    // now and then (about one flip in six) the picture wobbles as it catches
    if (Date.now() > warmUntil && Math.random() < 0.16) {
      box.classList.remove('wobble');
      void box.offsetWidth;
      box.classList.add('wobble');
      clearTimeout(wobbleTimer);
      wobbleTimer = setTimeout(function () { box.classList.remove('wobble'); }, 800);
    }
    if (!flipGlitch) return;
    flipGlitch = false;
    if (Date.now() > warmUntil) glitch(0.35 + Math.random() * 0.4, 0.55 + Math.random() * 0.45);
  }

  // ---- Poor reception, now and then, as a weak signal looked on a real
  // set: the line hold slips, so a band of the picture tears, slanting
  // sideways, and drifts down it, with the top bent over; a fainter second
  // picture beside the first; the colour washing out and coming off the
  // outlines; snow in the picture, thickest along the tear; hiss; and, a
  // bad one, the dark bar between frames rolling through. A browser only
  // lets a page bend a video from another site from a layer laid over it
  // (a "backdrop" filter), so that is how it's done; a browser that can't
  // (Safari) gets the snow and hiss alone. A set of patterns is drawn once
  // and played one after another.
  var glitchLayer = document.getElementById('tv-glitch'), zigzags = 0, glitchRun = 0;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function makeZigzags() {
    var defs = document.getElementById('tv-barrel').parentNode, svg = 'http://www.w3.org/2000/svg';
    var lines = 240, count = 24, phase = Math.random();
    function make(name, attrs) {
      var el = document.createElementNS(svg, name);
      attrs.forEach(function (a) { el.setAttribute(a[0], a[1]); });
      return el;
    }
    // (two sets: the tear of bad reception, and "bar", the thick bar that
    // rolls over a picture just tuned in: taller, zigzagging from side to
    // side down its height, the rest of the picture all but still)
    for (var m = 0; m < count * 2; m++) {
      var bar = m >= count, n = m % count;
      var map = document.createElement('canvas'), ink, dots;
      // the tear drifts down the picture, from above the top to below the bottom
      var tear = (n / count) * 1.3 - 0.15, half = bar ? BAR : 0.05 + 0.03 * Math.sin(n * 1.7 + phase * 6);
      var flag = bar ? 0 : 0.45 + 0.35 * Math.sin((n / count + phase) * Math.PI * 4);
      map.width = 1;
      map.height = lines;
      ink = map.getContext('2d');
      dots = ink.createImageData(1, lines);
      for (var y = 0; y < lines; y++) {
        var at = y / lines, d = at - tear, push, lift = 0;
        push = flag * Math.exp(-at / 0.05)                                       // the top bends over
          + (bar ? 0.02 : 0.1) * Math.sin((at * 1.3 + n / count + phase) * Math.PI * 2);   // a slow sway
        if (Math.abs(d) < half && bar) {                                        // the bar: zigzagging, most in its middle
          var in_ = (d + half) / (2 * half), zig = Math.abs(((y + n * 3) % 14) / 7 - 1) * 2 - 1;
          push += Math.sin(in_ * Math.PI) * (0.55 * zig + 0.3 * (Math.random() * 2 - 1)) + 0.25 * in_;
          lift = 0.3 * Math.sin(in_ * Math.PI);
        } else if (Math.abs(d) < half) {                                        // the tear: slanting further and further across
          var in_ = (d + half) / (2 * half);
          push += 0.95 * in_ + 0.22 * (Math.random() * 2 - 1);
          lift = 0.5 * Math.sin(in_ * Math.PI);
        } else if (d >= half && !bar) {
          push += 0.3 * Math.exp(-(d - half) / 0.08);                           // and settling back under it
        }
        push += 0.05 * (Math.random() * 2 - 1);                                  // each line's own jitter (slight)
        dots.data[y * 4] = 128 + 127 * Math.max(-1, Math.min(1, push));
        dots.data[y * 4 + 1] = 128 + 127 * lift;
        dots.data[y * 4 + 3] = 255;
      }
      ink.putImageData(dots, 0, 0);
      var filter = make('filter', [['id', (bar ? 'tv-bar' : 'tv-zig') + n], ['x', 0], ['y', 0], ['width', 1], ['height', 1], ['primitiveUnits', 'objectBoundingBox'], ['color-interpolation-filters', 'sRGB']]);
      var shift = make('feDisplacementMap', [['in', 'SourceGraphic'], ['in2', 'map'], ['scale', 0], ['xChannelSelector', 'R'], ['yChannelSelector', 'G'], ['result', 'torn']]);
      var ghost = make('feOffset', [['in', 'torn'], ['dx', 0], ['dy', 0], ['result', 'ghost']]);
      var both = make('feComposite', [['in', 'torn'], ['in2', 'ghost'], ['operator', 'arithmetic'], ['k1', 0], ['k2', 1], ['k3', 0], ['k4', 0], ['result', 'both']]);
      var red = make('feOffset', [['in', 'red'], ['dx', 0], ['dy', 0], ['result', 'bled']]);
      filter.appendChild(make('feImage', [['x', 0], ['y', 0], ['width', 1], ['height', 1], ['preserveAspectRatio', 'none'], ['result', 'map'], ['href', map.toDataURL()]]));
      filter.appendChild(shift);
      filter.appendChild(ghost);
      filter.appendChild(both);
      filter.appendChild(make('feColorMatrix', [['in', 'both'], ['type', 'matrix'], ['values', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'], ['result', 'red']]));
      filter.appendChild(red);
      filter.appendChild(make('feColorMatrix', [['in', 'both'], ['type', 'matrix'], ['values', '0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0'], ['result', 'rest']]));
      filter.appendChild(make('feComposite', [['in', 'bled'], ['in2', 'rest'], ['operator', 'arithmetic'], ['k1', 0], ['k2', 1], ['k3', 1], ['k4', 0]]));
      defs.appendChild(filter);
      (bar ? barZigs : zigs).push({ shift: shift, ghost: ghost, both: both, red: red, tear: tear });
    }
    zigzags = count;
  }
  // seconds: how long; strength: 0-1, how badly
  var zigs = [], barZigs = [], fuzz = 0, fuzzBand = 0, fuzzWide = 0.06, rollBar = null, barTill = 0;
  // (bar: not a tear but the thick bar, floating up and down: see barAt)
  function glitch(seconds, strength, bar) {
    if (calm || !on) return;
    if (!bar && performance.now() < barTill) return;   // (the bar is rolling: left to it)
    barTill = bar ? performance.now() + seconds * 1000 : 0;
    if (!zigzags) makeZigzags();
    cancelAnimationFrame(glitchRun);
    var start = performance.now(), last = 0, n = Math.random() * zigzags | 0, way = Math.random() < 0.5 ? 1 : -1;
    var level = 1, holdTill = 0;
    // a bad one, sometimes: the frame hold slips too, and the dark bar
    // between two frames rolls through the picture
    var roll = !bar && strength > 0.5 && Math.random() < 0.4, rollFrom = Math.random() * 0.5;
    if (!rollBar) {
      rollBar = document.createElement('div');
      rollBar.style.cssText = 'position:absolute;left:0;right:0;height:8%;display:none;background:linear-gradient(transparent,rgba(0,0,0,.8) 35%,rgba(0,0,0,.8) 60%,rgba(255,255,255,.1) 72%,transparent)';
      glitchLayer.appendChild(rollBar);
    }
    box.classList.add('glitch');          // snow in the picture with it (see the styles, and grain)
    grain(true);
    swell(seconds, (bar ? 0.03 : 0.05) * strength);
    (function run(now) {
      var k = (now - start) / (seconds * 1000);
      if (k >= 1) { endGlitch(); return; }
      glitchRun = requestAnimationFrame(run);
      if (now - last < 30) return;        // about 30 changes a second
      last = now;
      n = (n + 1) % zigzags;
      // It comes in at once and dies away, in fits: the signal holds at one
      // level for a moment, then another, now and then nearly clean.
      if (now >= holdTill) {
        level = bar ? 0.75 + Math.random() * 0.25 : Math.random() < 0.15 ? 0.15 : 0.45 + Math.random() * 0.55;
        holdTill = now + 50 + Math.random() * 140;
      }
      var strong = strength * (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 1.2)) * level;
      if (bar) n = Math.max(0, Math.min(zigzags - 1, Math.round((barAt(now) + 0.15) / 1.3 * zigzags)));
      var z = (bar ? barZigs : zigs)[n];
      fuzz = strong;
      fuzzBand = bar ? barAt(now) : z.tear;
      fuzzWide = bar ? BAR * 0.6 : 0.06;
      rollBar.style.display = roll ? '' : 'none';
      if (roll) rollBar.style.top = (((rollFrom + k * 1.4) % 1.1) * 100 - 9) + '%';
      if (safari) return;
      z.shift.setAttribute('scale', (way * strong * 0.2).toFixed(4));
      // a fainter second picture a little to the side (the signal arriving
      // twice), and the colour drifting off the outlines
      var faint = 0.3 * strong;
      z.ghost.setAttribute('dx', (0.012 + 0.03 * strong).toFixed(4));
      z.both.setAttribute('k2', (1 - faint).toFixed(3));
      z.both.setAttribute('k3', faint.toFixed(3));
      z.red.setAttribute('dx', (way * 0.012 * strong).toFixed(4));
      // weak, the colour goes first; the picture washes out and flutters
      glitchLayer.style.backdropFilter = 'url(#tv-' + (bar ? 'bar' : 'zig') + n + ') saturate(' + (1 - 0.8 * strong).toFixed(2) +
        ') contrast(' + (1 - 0.3 * strong).toFixed(2) + ') brightness(' + (1 + strong * (Math.random() * 0.35 - 0.08)).toFixed(2) + ')';
    })(start);
  }
  function endGlitch() {
    cancelAnimationFrame(glitchRun);
    barTill = 0;
    glitchLayer.style.backdropFilter = '';
    if (rollBar) rollBar.style.display = 'none';
    fuzz = 0;
    box.classList.remove('glitch');
    if (!snowy()) grain(false);
  }
  // and out of nowhere, every few minutes, a moment of it while watching
  var strayTimer = null;
  function strays() {
    clearTimeout(strayTimer);
    if (!on) return;
    strayTimer = setTimeout(function () {
      if (on && !document.hidden && onAir && onAir.classList.contains('live')) glitch(0.4 + Math.random() * 1.1, 0.35 + Math.random() * 0.5);
      strays();
    }, (120 + Math.random() * 300) * 1000);
  }
  // Every channel (the one on, and those playing out of sight, see ahead
  // below) gets its next video ready before the current one ends (a channel
  // of one video gets that one ready again): it is started out of sight,
  // silent, 15 seconds early, and swapped in when the timetable says, a
  // second before the end (see turnOf). So neither YouTube's end screen nor
  // its opening title, spinner or buttons is ever seen, and there is no gap.
  var standby = null;        // { frame, i, state, readyAt, silent, early } for the video waiting its turn
  var onAir = null;          // the player of the video on now
  var lastState = -1;        // what the player last said it was doing (3: loading)
  function post(frame, message) {
    if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(message), '*');
  }
  // A browser plays a video with sound only once the visitor has pressed or
  // clicked something on the page; before that, a player started silent is
  // started muted instead (see quietPlay). Safari, and every browser on an
  // iPhone or iPad, wants a click inside the player itself, which the
  // players here can't have, so there the TV starts muted: MUTE shows, and
  // VOL + asks for the sound.
  var pressed = false;
  ['keydown', 'mousedown', 'pointerdown', 'touchend'].forEach(function (type) {
    window.addEventListener(type, function () { pressed = true; }, true);
  });
  function touched() { return navigator.userActivation ? navigator.userActivation.hasBeenActive : pressed; }
  var clickForSound = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium\//.test(navigator.userAgent);
  function quietPlay(spot) {            // the browser wouldn't start it with sound: muted, then
    spot.silent = true;
    spot.early = !touched();            // (nothing pressed yet: the sound can come back once something is)
    post(spot.frame, { event: 'command', func: 'mute', args: [] });
    post(spot.frame, { event: 'command', func: 'playVideo', args: [] });
  }
  // A player muted that way, coming on: does it stay muted (the browser
  // would only stop it again), or can it have its sound?
  function keptQuiet(spot) { return !!spot.silent && (!spot.early || clickForSound); }
  // Whether the browser may still be holding a video back for its sound:
  // in Safari, always; anywhere else, only till the page is first pressed.
  // (Once it has been, a video stopping or slow to start is something
  // else: the browser catching up after saving memory, say. It is just
  // asked to go on, or started afresh, keeping its sound.)
  function soundMayBeHeld() { return clickForSound || !touched(); }
  function playerFrame(link, from, quiet) {
    var src = address(link, from);
    if (!src) return null;
    var frame = document.createElement('iframe');
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    // A waiting video is started by hand at volume 0 rather than "muted":
    // YouTube remembers a mute and would start later videos silent too.
    frame.src = quiet ? src.replace('autoplay=1', 'autoplay=0') : src;
    fit(frame, link);
    return frame;
  }
  // The next video of channel c (item i of its list), started out of sight
  // and silent. Returns its { frame, ... }, or null.
  function nextPlayer(c, i) {
    var frame = playerFrame(CHANNELS[c][1][i], 0, true);
    if (!frame) return null;
    frame.className = 'standby';
    frame.setAttribute('aria-hidden', 'true');
    var next = { frame: frame, c: c, i: i, state: -1, readyAt: 0, silent: false, early: false };
    frame.addEventListener('load', function () {
      var nowOn = frame === onAir;     // (it had to take over before it had even loaded)
      post(frame, { event: 'listening', id: 2, channel: 'widget' });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      post(frame, { event: 'command', func: 'setVolume', args: [nowOn ? volume : 0] });
      post(frame, { event: 'command', func: 'playVideo', args: [] });
      if (nowOn && !muted) post(frame, { event: 'command', func: 'unMute', args: [] });
    });
    frameBox.appendChild(frame);
    return next;
  }
  // News from a next video getting ready. False if it has gone from YouTube
  // (its player is closed; the one after should be got ready instead).
  function heardNext(next, word) {
    if (word.event === 'onError') { gone[videoId(CHANNELS[next.c][1][next.i])] = true; next.frame.remove(); return false; }
    if (word.event === 'onAutoplayBlocked') { quietPlay(next); return true; }
    var state = word.info && word.info.playerState;
    if (typeof state === 'number') {
      next.state = state;
      if (state === 1 && !next.readyAt) next.readyAt = Date.now();
    }
    return true;
  }
  function prepareNext(i) { standby = nextPlayer(channel, i); }
  // In a background tab the browser won't start a newly made player until
  // you come back, so there the next video is loaded into the player that is
  // already running, which carries on. (That can show YouTube's loading
  // spinner for a moment, but nobody is looking.)
  var changedAt = 0;         // when the video was last changed this way
  function carryOn(to) {               // to: { i, t } to jump to; otherwise the next video, from its start
    var links = CHANNELS[channel][1];
    var next = to || { i: following(channel, item), t: 0 };
    var video = videoId(links[next.i]);
    if (standby) { standby.frame.remove(); standby = null; }
    if (onAir) fit(onAir, links[next.i]);
    changedAt = Date.now();
    liveT = -Infinity;
    if (next.i === item) tell('seekTo', [next.t, true]);
    else if (video) tell('loadVideoById', [video, next.t]);
    item = next.i;
  }
  // The next video takes over this many seconds before the one on ends: the
  // moment it takes to go back to its start and be seen playing from there
  // (the one ending plays on meanwhile: see swapIn).
  var TAKE_OVER = 0.6;
  function swapIn() {                   // the waiting video takes over, from its start
    var old = onAir, next = standby;
    // Seamless, when it can be: sent back to its start a few seconds ago,
    // out of sight (see the messages below), it has been playing on from
    // there since, long enough for anything YouTube put over it to have
    // gone. So it just comes on as the one before ends: no jump back now,
    // nothing to wait for, no snow. (Idling since, it is seen from under a
    // second in: its beginning.)
    // One that isn't there yet is sent to its start now, and comes on as a
    // channel just tuned to does, the snow covering the wait.
    var ready = next.state === 1 && !!next.rewound && next.readyAt && Date.now() - next.readyAt > 2800;
    standby = null;
    onAir = next.frame;
    mustMove = false;
    liveT = -Infinity;
    liveMovedAt = ready ? Date.now() : 0;
    if (!ready) post(next.frame, { event: 'command', func: 'seekTo', args: [0, true] });
    post(next.frame, { event: 'command', func: 'setPlaybackRate', args: [1] });   // (it was idling: see the messages below)
    post(next.frame, { event: 'command', func: 'playVideo', args: [] });     // (in case it had run to its end meanwhile)
    next.frame.className = ready ? 'live' : '';
    if (ready) lightUp();
    playingSince = ready ? Date.now() - 2 * SETTLE : next.state === 1 && next.readyAt || 0;
    liveSince = next.state === 1 && next.readyAt || 0;
    tuning = !ready;
    // (one playing, only just started, is running all the same: it is shown
    // once YouTube's button has cleared; one not yet playing is watched)
    if (!ready) { lastState = next.state; running = next.state === 1; watch(); }
    clearTimeout(hideTimer);
    hideTimer = null;
    next.frame.removeAttribute('aria-hidden');
    next.frame.title = CHANNELS[channel][0];
    if (old) old.remove();
    item = next.i;
    soundOf(next);
  }
  function soundOf(next) {              // the sound of a video just taken over (should the browser stop it for that, it goes on silent: see the messages below)
    if (!muted && !keptQuiet(next)) { soundBack(); return; }
    if (!muted) say('MUTE  (VOL +)', true, true);
    muted = true;
    tell('mute');
    tell('setVolume', volume);
  }

  // Like real broadcasts, the channels go on whether anyone watches or not.
  // With the set on, the channels near the one on (NEAR each way) are kept
  // playing too: silent and out of sight, each at what it has on now, and
  // each getting its next video ready before the end, the same as the one
  // on. Flipping to one just brings it on, at once: no wait for YouTube to
  // start, so no dark moment and none of its buttons. The channel left
  // behind carries on out of sight, ready to flip back to, and the nearest
  // one on along the way not yet going is started at once, so flipping on
  // and on finds them ready. They are all started together; until one has
  // had a moment to start, flipping to it shows dark.
  // (Not while the TV is tucked away.) On a computer that is every channel,
  // each player being small (see sizePlayers); on a phone or tablet, where
  // data and battery count for more, only those near the one on, the
  // further ones being left until the set comes near them.
  //
  // Switched off, the channel it is on carries on the same way, silent and
  // out of sight, for as long as the page is open, so switching back on
  // brings it straight back, at whatever it has got to by then.
  //
  // Getting ready: the moment the page opens, while the enter screen is up,
  // the channel the set is on and those near it (on a computer, all of
  // them) are started the same way with the set still off, all together, so
  // switching on (or coming in, which switches it on) brings the channel on
  // at once, its picture lighting up as the tube warms, YouTube's start long
  // over. Coming in without the TV, or still being on the enter screen two
  // minutes on, lets the others go.
  //
  // (None of it while the page is in a background tab, where nobody sees
  // it, or when the browser asks to save data. Coming back to the page, the
  // set picks up wherever its channels have got to, by the clock.)
  var ahead = {};            // channel number: { frame, i, state, readyAt, changedAt, fixedAt, fixes, silent, early, next }
  var aheadTimer = null;
  var getReady = false, readyTimer = null;
  function wantAhead() { return !document.hidden && !(navigator.connection && navigator.connection.saveData); }
  var NEAR = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 2   // (a touch screen)
    : Math.floor(CHANNELS.length / 2);                                          // (all of them)
  function keepAhead(k) {
    if (retired) return false;          // (on the main page, let in: no TV, see toLogo)
    var n = CHANNELS.length;
    if (!CHANNELS[k][1].length || Math.min((k - channel + n) % n, (channel - k + n) % n) > NEAR) return false;
    return on ? open && k !== channel : getReady || k === channel;
  }
  function covered(k) { return !!ahead[k] || (k === channel && !!onAir); }   // (it has a player already)
  function apart(k) {                   // how far channel k is from the one on (up before down)
    var n = CHANNELS.length, up = (k - channel + n) % n, down = (channel - k + n) % n;
    return up <= down ? up * 2 : down * 2 + 1;
  }
  // first: a channel to get ready straight away; wait: how long the rest wait
  function arrangeAhead(first, wait) {
    clearTimeout(aheadTimer);
    var list = [];
    if (wantAhead()) {
      for (var k = 0; k < CHANNELS.length; k++) if (keepAhead(k)) list.push(k);
      list.sort(function (a, b) { return apart(a) - apart(b); });
    }
    for (var c in ahead) if (list.indexOf(+c) < 0) letAheadGo(+c);
    if (!on) first = list[0];           // (getting ready: all of them at once, the channel the set is on first)
    if (list.indexOf(first) >= 0 && !covered(first)) prepareAhead(first);
    // the rest all together: at once with the set off, otherwise a moment
    // later, once the channel on has got going
    function rest() {
      if (!wantAhead()) return;
      for (var j = 0; j < list.length; j++) if (keepAhead(list[j]) && !covered(list[j])) prepareAhead(list[j]);
    }
    if (!on) rest();
    else aheadTimer = setTimeout(rest, wait === undefined ? 2500 : wait);
  }
  function prepareAhead(c) {
    var links = CHANNELS[c][1], now = onNow(c);
    if (gone[videoId(links[now.i])]) return;      // (none of its videos left)
    var frame = playerFrame(links[now.i], now.t, true);
    if (!frame) return;
    frame.className = 'ahead';
    frame.setAttribute('aria-hidden', 'true');
    ahead[c] = { frame: frame, i: now.i, state: -1, readyAt: 0, changedAt: 0, fixedAt: 0, fixes: 0, silent: false, early: false, next: null, lastT: -Infinity, movedAt: 0 };
    frame.addEventListener('load', function () {
      // (flipped to before it had even loaded: its sound, unless that is
      // still to come as the set warms up, see bringOn)
      var withSound = frame === onAir && soundHeld !== frame && !muted;
      post(frame, { event: 'listening', id: 3, channel: 'widget' });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      post(frame, { event: 'command', func: 'setVolume', args: [withSound ? volume : 0] });
      post(frame, { event: 'command', func: 'playVideo', args: [] });
      if (withSound) post(frame, { event: 'command', func: 'unMute', args: [] });
    });
    frameBox.appendChild(frame);
  }
  function heardAhead(c, word) {        // news from a channel playing out of sight
    var spot = ahead[c], links = CHANNELS[c][1], info = word.info;
    if (word.event === 'onError') {     // its video has gone from YouTube: what it shows instead (see stand)
      gone[videoId(links[spot.i])] = true;
      var instead = onNow(c);
      if (gone[videoId(links[instead.i])]) letAheadGo(c); else aheadTo(c, instead);
      return;
    }
    if (word.event === 'onAutoplayBlocked') { quietPlay(spot); return; }
    if (!info || typeof info !== 'object') return;
    if (typeof info.playerState === 'number') {
      spot.state = info.playerState;
      if (spot.state === 1 && !spot.readyAt) spot.readyAt = Date.now();
      if (spot.state !== 1) spot.readyAt = 0, spot.unsettled = false;   // (it starts afresh, out of sight, as usual)
    }
    if (typeof info.currentTime === 'number') {   // (when it was last seen moving on: see bringOn)
      if (spot.state === 1 && info.currentTime > spot.lastT && info.currentTime - spot.lastT < 3) {
        spot.movedAt = Date.now();
        // (one that went on again without saying so is playing from now: see stepAside)
        if (!spot.readyAt) spot.readyAt = spot.movedAt;
      }
      spot.lastT = info.currentTime;
    }
    if (Date.now() - spot.changedAt < 3000) return;
    if (spot.state === 0) { aheadNext(c); return; }
    if (spot.state === 1 && typeof info.currentTime === 'number') {
      // kept to the timetable (see onNow; less and less often if it can't keep up)
      if (Date.now() - spot.fixedAt > 3000 * (1 + Math.min(spot.fixes, 10))) {
        if (inStep(c, spot.i, info.currentTime, 1)) spot.fixes = 0;
        else { spot.fixes++; aheadTo(c, onNow(c)); return; }
      }
      var left = leftOf(c, spot.i, info.currentTime);
      if (left < 15 && !spot.next) spot.next = nextPlayer(c, following(c, spot.i));
      if (left < 0.25) aheadNext(c);
    }
  }
  function aheadTo(c, to) {             // a channel out of sight put where the timetable has it: { i, t }
    var spot = ahead[c], links = CHANNELS[c][1];
    spot.fixedAt = Date.now();
    if (to.i === spot.i) { post(spot.frame, { event: 'command', func: 'seekTo', args: [to.t + 0.5, true] }); return; }
    if (spot.next) { spot.next.frame.remove(); spot.next = null; }
    spot.i = to.i;
    spot.changedAt = Date.now();
    spot.readyAt = 0;
    spot.unsettled = false;
    fit(spot.frame, links[to.i]);
    post(spot.frame, { event: 'command', func: 'loadVideoById', args: [videoId(links[to.i]), to.t + 0.5] });
  }
  function aheadNext(c) {               // its video is over (or gone): the next comes on
    var spot = ahead[c], links = CHANNELS[c][1], next = spot.next;
    spot.next = null;
    spot.changedAt = Date.now();
    if (next) {                         // already going out of sight: it takes over, from its start
      spot.frame.remove();
      spot.frame = next.frame;
      spot.frame.className = 'ahead';
      spot.i = next.i;
      spot.state = next.state;
      // (sent back to its start, it goes on afresh: YouTube's button may
      // come up over it again for a moment, so it counts from now)
      spot.readyAt = next.state === 1 ? Date.now() : 0;
      spot.unsettled = false;
      spot.silent = next.silent;
      spot.early = next.early;
      spot.lastT = -Infinity;
      spot.movedAt = next.state === 1 ? Date.now() : 0;
      post(spot.frame, { event: 'command', func: 'seekTo', args: [0, true] });
      post(spot.frame, { event: 'command', func: 'playVideo', args: [] });
    } else {                            // none: the next, in the same player
      spot.i = following(c, spot.i);
      spot.readyAt = 0;
      spot.unsettled = false;
      spot.lastT = -Infinity;
      fit(spot.frame, links[spot.i]);
      post(spot.frame, links.length === 1 ? { event: 'command', func: 'seekTo', args: [0, true] }
        : { event: 'command', func: 'loadVideoById', args: [videoId(links[spot.i]), 0] });
    }
  }
  function letAheadGo(c) {
    var spot = ahead[c];
    if (!spot) return;
    spot.frame.remove();
    if (spot.next) spot.next.frame.remove();
    delete ahead[c];
  }
  function stepAside(from) {            // the channel being left (or switched off) carries on out of sight
    var frame = onAir, next = standby;
    clearTimeout(rampTimer);
    onAir = null;
    standby = null;
    // (one that hadn't even started yet is simply closed: it is got ready
    // again properly, out of sight and silent, if it's still wanted)
    if (!frame || !wantAhead() || !keepAhead(from) || lastState !== 1) {
      if (frame) frame.remove();
      if (next) next.frame.remove();
      return;
    }
    var wasUp = frame.classList.contains('live');   // (asked before it is put out of sight: see unsettled, below)
    post(frame, { event: 'command', func: 'setVolume', args: [0] });
    frame.className = 'ahead';
    frame.setAttribute('aria-hidden', 'true');
    // (it takes its next video along, if that was already getting ready)
    // It has been playing since it was seen to start, so if it is come
    // back to soon, YouTube's button may still be fading over it (see
    // bringOn). One asked to go on again and not yet seen moving (see the
    // return to the page, below) isn't known to be playing at all.
    // Left before its picture was even up (flipped on from while the snow
    // still hid YouTube's button over it): it counts from now, as one just
    // started out of sight does, so come back to after that wait its
    // picture is there at once, and sooner, the snow covers what is left.
    var since = mustMove ? 0 : wasUp ? playingSince || Date.now() : Date.now();
    var unsettled = false;
    ahead[from] = { frame: frame, i: item, state: 1, readyAt: since, unsettled: unsettled, changedAt: changedAt, fixedAt: stepFixAt, fixes: stepFixes, silent: muted, early: false, next: next, lastT: liveT, movedAt: liveMovedAt };
  }
  // soundAfter: milliseconds till its sound comes (rising) as the set is switched on;
  // recheck: the set is being switched on after a while (see below)
  function bringOn(spot, soundAfter, recheck) {  // a channel kept playing out of sight comes on
    delete ahead[channel];
    clearTimeout(tuneTimer);
    clearTimeout(hideTimer);
    hideTimer = null;
    snowOn(false);
    if (standby) standby.frame.remove();
    standby = spot.next;                // (its next video, if already getting ready)
    onAir = spot.frame;
    item = spot.i;
    changedAt = spot.changedAt;
    stepFixAt = spot.fixedAt;
    stepFixes = spot.fixes;
    lastState = spot.state;
    // It shows at once if it was seen moving on just now. Switched on after
    // a while, though (or one not heard moving on lately), it may have been
    // stopped in the meantime without saying so, by the browser, say, with
    // YouTube's button left showing over it. Then the glass stays dark, the
    // player is asked to go on, and the picture comes once it is seen moving
    // on (and, if it only started a moment ago, once YouTube's button has
    // faded: see liveSince); a set being switched on goes on warming up till
    // then (see lightUp). (See watch() for one that doesn't.)
    liveT = spot.lastT === undefined ? -Infinity : spot.lastT;
    liveMovedAt = spot.movedAt || 0;
    // (one left before its picture was up, come back to soon: see stepAside)
    if (spot.unsettled && spot.readyAt && Date.now() - spot.readyAt > 15000) spot.unsettled = false;
    liveSince = spot.state === 1 && (spot.unsettled ? Date.now() : spot.readyAt) || 0;
    mustMove = spot.state === 1 && (!!recheck || Date.now() - liveMovedAt > 1500);
    running = spot.state === 1 && !mustMove;
    // (one still starting shows once it plays, as usual; one only just
    // started, once YouTube's button over it has cleared: see SETTLE)
    var ready = running && spot.readyAt && !spot.unsettled && Date.now() - spot.readyAt > settle();
    playingSince = ready ? Date.now() - 2 * SETTLE : running ? (spot.unsettled ? Date.now() : spot.readyAt) : 0;
    tuning = !ready;
    onAir.className = ready ? 'live' : '';
    note('ch ' + (channel + 1) + (ready ? ' at once' : ' KEPT BACK') + ': state ' + spot.state + ', seen moving ' + (liveMovedAt ? Date.now() - liveMovedAt + ' ms ago' : 'never') +
      ', playing for ' + (spot.readyAt ? Date.now() - spot.readyAt + ' ms' : 'unknown') + (spot.unsettled ? ', left in its snow' : '') + (recheck ? ', recheck' : '') + ', wait ' + settle());
    if (ready) {
      lightUp();
      // Flipped to from snow (another channel still tuning in, or the empty
      // one): the picture is there at once and the snow gone, as on a real
      // set, with no thinning out and no bar.
      clearTimeout(tunedTimer);
      tuningSince = 0;
      box.classList.remove('tuning');
      box.classList.remove('tuned');
      endGlitch();
      hissOn(false);
      grain(false);
    }
    onAir.removeAttribute('aria-hidden');
    onAir.title = CHANNELS[channel][0];
    muted = false;
    silentTry = 0;
    if (!running) tell('playVideo');
    // the sound cuts out for a split second while the set retunes
    var frame = onAir, at = Date.now();
    soundHeld = frame;
    setTimeout(function () {
      if (soundHeld === frame) soundHeld = null;
      if (onAir !== frame || !on) return;
      // (not if turned up by hand meanwhile, or gone on silent meanwhile
      // because the browser wouldn't let it have its sound: see the messages)
      if (soundBackAt <= at && !muted) {
        if (keptQuiet(spot)) { muted = true; tell('setVolume', volume); say('MUTE  (VOL +)', true, true); }
        else soundBack(soundAfter ? 400 : 0);
      }
      if (!running) tell('playVideo');  // (in case the browser held it back out of sight)
    }, soundAfter || 150);
    if (ready) comeIn(); else watch();
  }
  var soundHeld = null;      // the player on whose sound is still to come (see above)
  window.addEventListener('message', function (event) {
    if (typeof event.data !== 'string') return;
    var word;
    if (standby && event.source === standby.frame.contentWindow) {
      try { word = JSON.parse(event.data); } catch (e) { return; }
      if (!heardNext(standby, word)) {             // a video that has gone: line up the one after
        var after = following(channel, standby.i);
        standby = null;
        if (after !== item) prepareNext(after);
      }
      return;
    }
    for (var c in ahead) {
      var spot = ahead[c];
      if (event.source === spot.frame.contentWindow) {
        try { heardAhead(+c, JSON.parse(event.data)); } catch (e) {}
        return;
      }
      if (spot.next && event.source === spot.next.frame.contentWindow) {
        try { word = JSON.parse(event.data); } catch (e) { return; }
        if (!heardNext(spot.next, word)) {         // (the same, out of sight)
          var then = following(+c, spot.next.i);
          spot.next = then !== spot.i ? nextPlayer(+c, then) : null;
        }
        return;
      }
    }
    var frame = onAir;
    if (!frame || event.source !== frame.contentWindow) return;
    var state;
    try { var data = JSON.parse(event.data); state = data.info && data.info.playerState; } catch (e) { return; }
    if (data.event === 'onAutoplayBlocked') { if (!running && !silentTry) silent(); return; }
    // (a browser that pauses a video whose sound is turned back on without
    // a click inside it: silent again, and say so. Where that can't be why,
    // see soundMayBeHeld, it is asked to go on, and only one that stops
    // again at once is taken to be that after all.)
    if (state === 2 && Date.now() - soundBackAt < 1500) {
      var again = Date.now() - pausedAt < 5000;
      soundBackAt = 0;
      if (soundMayBeHeld() || again) {
        silent();
        silentTry = 0;
        say('MUTE  (VOL +)', true, true);
      } else {
        pausedAt = soundBackAt = Date.now();
        tell('playVideo');
      }
    }
    if (data.event === 'onError' && on && CHANNELS[channel] && CHANNELS[channel][1].length > 1) {
      // this video has gone from YouTube: what the channel shows instead (see stand)
      gone[videoId(CHANNELS[channel][1][item])] = true;
      var instead = onNow();
      if (gone[videoId(CHANNELS[channel][1][instead.i])]) { tune(); return; }   // (none left: see tune)
      if (document.hidden) { carryOn(instead); return; }
      tune(true);
      return;
    }
    var info = data.info;
    if (typeof state === 'number') lastState = state;
    heardAt = Date.now();
    if (lastState === 1 && data.info) {
      // (alive: it says it is playing, or gives its clock; not just its
      // volume, which even a player that is stuck answers)
      var clock = data.info.currentTime;
      if (state === 1 || typeof clock === 'number') aliveAt = heardAt;
      if (typeof clock === 'number') {
        // (moving on as a playing video does, not jumping: a jump is a seek)
        if (clock > liveT && clock - liveT < 3) {
          // seen going: up it comes, at once if it has been going a while;
          // one that had stopped and has only just gone on again, or that
          // only started a moment ago out of sight (a set switched on just
          // after the page opened, say), once YouTube's button has faded
          if (mustMove) {
            mustMove = false;
            running = true;
            tuning = true;
            playingSince = heardAt - liveMovedAt > 1500 ? heardAt : Math.min(liveSince || heardAt, heardAt);
          }
          liveMovedAt = heardAt;
        }
        liveT = clock;
      }
    }
    showPicture(frame);
    if (info && on && CHANNELS[channel]) {          // note what is on and how far in
      var links = CHANNELS[channel][1], link = links[item];
      // The length of a video not listed, as YouTube gives it (not just after
      // the video was changed inside the same player: for a moment it still
      // gives the old video's).
      if (info.duration > 0 && !listed(link) && Date.now() - changedAt > 5000) learned[link] = info.duration;
      // Kept to the timetable (see onNow). (Not just after the video was
      // changed inside the same player: for a moment it may still give the old
      // one's time.) Once the picture is up, where putting it right can be
      // seen, with more leeway and only now and then; out of sight, less and
      // less often if the connection just can't keep up.
      if (state === 1 && typeof info.currentTime === 'number' && Date.now() - changedAt > 3000) {
        var shown = frame.classList.contains('live') && !document.hidden;
        if (Date.now() - stepFixAt > (shown ? 20000 : 3000 * (1 + Math.min(stepFixes, 10)))) {
          if (inStep(channel, item, info.currentTime, shown ? 4.5 : 1)) stepFixes = 0;   // (a video just come on is a few seconds in already: see swapIn)
          else { keepStep(); return; }
        }
      }
      if (Date.now() - changedAt > 3000) {
        var left = typeof info.currentTime === 'number' ? leftOf(channel, item, info.currentTime) : Infinity;
        if (document.hidden) {                       // nobody is looking: see carryOn()
          if (left < 0.25 || state === 0) carryOn();
          return;
        }
        var ready = standby && standby.readyAt && Date.now() - standby.readyAt > 2800;
        if (left < 15 && !standby && running) prepareNext(following(channel, item));
        // (the next, playing out of sight, is sent back to its start a few
        // seconds before it comes on, so the jump back as it does is only a
        // short one, over what it has just played and so has loaded: see
        // swapIn. Should that first jump back have it load for a moment,
        // with YouTube's button over it, that clears out of sight: it counts
        // as just started from there.)
        if (left < TAKE_OVER + 3 && standby && standby.state === 1 && !standby.rewound) {
          standby.rewound = true;
          standby.readyAt = Date.now();
          post(standby.frame, { event: 'command', func: 'seekTo', args: [0, true] });
          // (and it idles there, at a quarter of its speed, so that it is
          // still at its very beginning when it comes on: see swapIn)
          post(standby.frame, { event: 'command', func: 'setPlaybackRate', args: [0.25] });
        }
        if (ready && (left < TAKE_OVER || state === 0)) { swapIn(); return; }
        if (state === 0 && standby) { swapIn(); return; }   // (not quite ready: it shows once it plays)
        if (state === 0) { tune(true); return; }     // ended with nothing ready: a moment of dark, then the next
      }
    }
    if (state === 1 && !running) {
      running = true;
      if (!mustMove) clearTimeout(tuneTimer);   // (one still to be seen moving on stays watched)
      if (silentTry) {                  // it was tried silent (see watch())
        if (Date.now() - silentTry < 3000) say('MUTE  (VOL +)', true, true);
        else soundBack();
        silentTry = 0;
      }
    }
  });
  // The video on has got out of step with the timetable (fallen behind on a
  // slow connection, say, or the computer slept): put back where it should
  // be. Inside the same video it is moved along (to half a second ahead, for
  // the moment it takes to load from there); another video is retuned to (a
  // moment of dark, then the picture) if someone is looking, otherwise loaded
  // quietly into the running player.
  var stepFixAt = 0, stepFixes = 0;    // when it was last put back in step; how many times running
  function keepStep() {
    var want = onNow();
    stepFixAt = Date.now();
    stepFixes++;
    if (want.i === item) tell('seekTo', [want.t + 0.5, true]);
    else if (document.hidden) carryOn(want);
    else tune(true);
  }
  function tune(next) {                 // next: the channel is moving on to its next video
    note('ch ' + (channel + 1) + ' loaded afresh' + (next ? ' (next video)' : ' (was not kept ready)'));
    clearTimeout(tuneTimer);
    clearTimeout(hideTimer);
    hideTimer = null;
    playingSince = 0;
    liveSince = 0;
    tuning = true;
    if (onAir) { onAir.remove(); onAir = null; }
    if (standby) { standby.frame.remove(); standby = null; }
    lastState = -1;
    running = false;
    mustMove = false;
    liveT = -Infinity;
    silentTry = 0;
    var wasMuted = muted;
    muted = false;
    if (!on) { arrangeAhead(); snowOn(false); osd.textContent = ''; return; }
    if (!CHANNELS.length) { snowOn(true); say('NO SIGNAL', true); return; }
    if (!next) say((channel < 9 ? '0' : '') + (channel + 1));
    // Snow only where there is no station. A channel that isn't already
    // playing out of sight (see ahead) needs a moment to start: the glass
    // stays dark till then.
    var links = CHANNELS[channel][1];
    snowOn(!links.length);
    if (!links.length) { flipGlitch = false; return; }
    var now = onNow();
    // (moving on from a video that has just ended, a moment before the
    // timetable does: the one after it, from its start)
    if (next && now.i === item && (!turnOf(links[item]) || turnOf(links[item]) - now.t < 3)) now = { i: following(channel, item), t: 0 };
    // (none of the channel's videos left on YouTube: an empty channel)
    if (gone[videoId(links[now.i])]) { snowOn(true); say('NO SIGNAL', true); flipGlitch = false; return; }
    item = now.i;
    stepFixAt = 0;
    stepFixes = 0;
    var src = address(links[item], now.t);
    if (!src) { snowOn(true); say('NO SIGNAL', true); return; }
    var frame = document.createElement('iframe');
    frame.title = CHANNELS[channel][0];
    fit(frame, links[item]);
    onAir = frame;
    frame.tabIndex = -1;
    frame.allow = 'autoplay; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = src;
    frame.addEventListener('load', function () {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      post(frame, { event: 'command', func: 'addEventListener', args: ['onError'] });
      post(frame, { event: 'command', func: 'addEventListener', args: ['onAutoplayBlocked'] });
      if (frame !== onAir) return;     // (flipped away from already)
      tell('setVolume', volume);
      tell('playVideo');
      if (next && wasMuted) { muted = true; tell('mute'); }
      else tell('unMute');             // YouTube may have remembered an old mute
      watch();
    });
    frameBox.appendChild(frame);
  }
  // Sound. Some browsers (Safari, for one) won't let a video start with
  // sound until you click inside it. YouTube says when that happens, and
  // the video is started silent at once: MUTE shows, and VOL + brings the
  // sound back. A video can also just be slow to start (still loading, or
  // YouTube showing an advert first), and that is not a reason to take its
  // sound away. So a video that hasn't started after 5 seconds is asked
  // again, with sound, and only one still not going 5 seconds after that is
  // tried silent. If that is what gets it going (straight away), sound
  // really was the trouble; if it starts later, it was only slow, and its
  // sound goes straight back on. (No waiting is counted while the page is in
  // a background tab, where browsers hold videos back until you return, or
  // while the video is loading.)
  var silentTry = 0;         // when the video on now was tried silent (0: it wasn't)
  var pausedAt = 0;          // when it last stopped just as its sound came back (see the messages)
  var soundBackAt = 0;       // when its sound was last turned back on
  var freshAt = 0;            // when a channel brought on last had to be started afresh (see watch)
  function watch() {
    var waits = 0, asked = false, asks = 0, from = Date.now();
    silentTry = 0;
    (function check() {
      tuneTimer = setTimeout(function () {
        if (running && !mustMove) return;
        if (document.hidden || (lastState === 3 && ++waits < 4)) { check(); return; }
        // One brought on that still hasn't been seen moving on (see bringOn):
        // if it says it is playing, it is playing something that doesn't move
        // its clock on (an advert, say), so up it comes; if it is silent or
        // stopped, it is started afresh, in a new player (not over and over).
        if (mustMove && aliveAt >= from) { mustMove = false; running = true; playingSince = Date.now() - 2 * SETTLE; showPicture(onAir); return; }
        if (mustMove && Date.now() - freshAt > 60000) { freshAt = Date.now(); tune(); return; }
        if (!asked) { asked = true; tell('playVideo'); check(); return; }
        // (where the browser can't be holding it back for its sound, see
        // soundMayBeHeld, it is only slow: it is asked again, and if it
        // still hasn't started half a minute on, started afresh, in a new
        // player, once a minute at most)
        if (soundMayBeHeld()) { silent(); return; }
        if (++asks > 4 && Date.now() - freshAt > 60000) { freshAt = Date.now(); tune(); return; }
        tell('playVideo');
        check();
      }, 5000);
    })();
  }
  function silent() {                   // start the video on now without sound
    clearTimeout(tuneTimer);
    clearTimeout(rampTimer);
    silentTry = Date.now();
    muted = true;
    tell('mute');
    tell('playVideo');
  }
  var rampTimer = null;
  function soundBack(rise) {            // rise: milliseconds for it to come up over (a set warming up)
    clearTimeout(rampTimer);
    muted = false;
    soundBackAt = Date.now();
    if (!rise) { tell('setVolume', volume); tell('unMute'); return; }
    var step = 0;
    (function up() {
      step++;
      tell('setVolume', Math.round(volume * step / 4));
      if (step === 1) tell('unMute');
      if (step < 4) rampTimer = setTimeout(up, rise / 4);
    })();
  }
  var awayTimer = null;
  function show() {
    box.classList.toggle('open', open);
    box.classList.toggle('on', on);
    box.classList.toggle('big', big);
    // Tucked away, the glass is off the screen, where a browser stops
    // drawing another site's frames: a player that started there would be
    // slid out with YouTube's button still over it. So once the set has
    // slid away its glass, players and all, is kept on the page, unseen
    // (.away in style.css), and put back as it is slid out.
    clearTimeout(awayTimer);
    if (open) box.classList.remove('away');
    else if (!box.classList.contains('away')) awayTimer = setTimeout(function () { box.classList.add('away'); }, 400);
    hideButton.setAttribute('aria-expanded', open);
    hideButton.textContent = open ? '‹' : '›';
    hideButton.title = open ? 'Tuck away' : 'Slide out';
    powerButton.setAttribute('aria-pressed', on);
    [].forEach.call(set.querySelectorAll('.tv-panel button'), function (b) { b.tabIndex = open ? 0 : -1; });
    leftDock.layout();
    arrangeAhead();
    announce();
  }
  // Tells the page which channel the set is on (and whether it is on), for
  // the chat: a 'tv-channel' event, only when that changes.
  var told = '';
  function announce() {
    var now = (channel + 1) + (on ? ' on' : ' off');
    if (now === told || !CHANNELS.length) return;
    told = now;
    window.tvNow = { number: channel + 1, name: CHANNELS[channel][0], on: on };   // (for a script loaded after this one)
    document.dispatchEvent(new CustomEvent('tv-channel', { detail: window.tvNow }));
  }
  // What the set is showing just now, for the chat's characters (tv/chat.js):
  // { video, advert }, or null while it is off or on an empty channel
  var ADVERTS = KIDS_ADS.concat(TEEN_ADS);
  window.tvWhatsOn = function () {
    if (!on || !CHANNELS.length || !CHANNELS[channel][1].length) return null;
    var now = onNow(), link = CHANNELS[channel][1][now.i];
    // (t: how far in it is, of length seconds: for which still of it to show them)
    return { video: videoId(link), advert: ADVERTS.indexOf(link) >= 0, t: Math.round(now.t), length: lengthOf(link) };
  };
  var backTimer = null;
  document.addEventListener('visibilitychange', function () {
    // (out of sight the other channels are let go; back on the page they
    // are got going again at once, so one flipped to soon after is ready,
    // or nearly)
    arrangeAhead(undefined, 300);
    // (and, as just after the page opens, they all start at once, from
    // nothing: their buttons are given longer to clear, see settle)
    if (!document.hidden) rushUntil = Math.max(rushUntil, Date.now() + 20000);
    clearTimeout(backTimer);
    if (document.hidden || !on || !onAir) return;
    // back on the page with the set on, and its channel was stopped while
    // the page was away (by the browser, say): it is asked to go on, and
    // shows once it does
    if (lastState === 2) { tuning = true; playingSince = 0; tell('playVideo'); return; }
    // One that says it is still playing is heard moving on again within a
    // moment. If it isn't, it stopped meanwhile without saying so, with
    // YouTube's button showing over it: the glass goes dark till it goes on
    // again (as when the set is switched on after a while, see bringOn).
    var frame = onAir, at = Date.now();
    backTimer = setTimeout(function () {
      if (onAir !== frame || !on || document.hidden || lastState !== 1 || mustMove || liveMovedAt >= at) return;
      mustMove = true;
      running = false;
      playingSince = 0;
      frame.classList.remove('live');
      tell('playVideo');
      clearTimeout(tuneTimer);
      watch();
    }, 700);
  });
  // Switching on: an old tube has to warm up, so the picture lights up slowly
  // out of the dark glass over a few seconds, dim at first, then up to full
  // brightness. A set switched off only a moment ago is still warm and comes
  // straight back; it cools over about a minute. (The page noting when it
  // was last switched off, or shut with the TV on, is how it knows.)
  // It lights (.lit) once it has warmed AND there is a picture for it to
  // show: the channel playing, past YouTube's button (see showPicture), or
  // snow. A channel still starting up, as one may be just after the page
  // has opened, keeps the glass dark, still warming, till then, as an old
  // set could take a while: its sound may come first, as it often did.
  // (After 12 seconds it lights all the same, picture or not.)
  var offAt = 0, warmUntil = 0;
  var heatedAt = 0, warmFor = 0, lightTimer = null;
  function lightUp() {
    if (!on || box.classList.contains('lit')) return;
    clearTimeout(lightTimer);
    var early = heatedAt - Date.now();
    if (early > 0) { lightTimer = setTimeout(lightUp, early); return; }
    var showing = box.classList.contains('snow') || !!(onAir && onAir.classList.contains('live'));
    if (!showing && early > -12000) { lightTimer = setTimeout(lightUp, 12000 + early); return; }
    box.classList.add('lit');
    warmUntil = Date.now() + warmFor * 1000;
    // (the channel number, drawn by the tube, is on show from now: see say)
    if (osd.textContent && !osdStays) {
      clearTimeout(osdTimer);
      osdTimer = setTimeout(function () { osd.textContent = ''; }, 2500 + warmFor * 1000);
    }
  }
  try { offAt = parseInt(localStorage.getItem('tvOffAt'), 10) || 0; } catch (e) {}
  function switchedOff() {
    offAt = Date.now();
    try { localStorage.setItem('tvOffAt', offAt); } catch (e) {}
  }
  window.addEventListener('pagehide', function () { if (on) switchedOff(); });
  function power(to, quiet) {          // quiet: no clunk (going off as it is put away)
    if (on === to) return;
    on = to;
    clearTimeout(offTimer);
    box.classList.remove('closing');
    if (on) {
      var away = offAt ? Math.max(0, Date.now() - offAt) / 1000 : Infinity;
      var heat = Math.exp(-away / 25);
      var wait = 0.9 - 0.85 * heat, warm = 2.8 - 2.45 * heat;     // seconds: 0.9 + 2.8 from cold
      box.style.setProperty('--warm', warm.toFixed(2) + 's');
      box.classList.remove('lit');
      heatedAt = Date.now() + wait * 1000;
      warmFor = warm;
      warmUntil = heatedAt + warm * 1000;       // (later if it has to wait for its picture: see lightUp)
      lightUp();
      flipGlitch = false;
      powerSound(true, heat, away);
      getReady = false;                 // (from now on the usual rules: see ahead)
      clearTimeout(readyTimer);
      // The channel has been going all along, out of sight (see ahead): it
      // comes straight on, at whatever it has got to, and its sound rises as
      // the tube begins to glow.
      var going = !!onAir, waiting = ahead[channel];
      if (going) {                      // (on again before it had even finished going off)
        say((channel < 9 ? '0' : '') + (channel + 1));
        if (muted) { tell('setVolume', volume); say('MUTE  (VOL +)', true, true); }
        else soundBack(300);
      } else {
        // (one that has stopped, rather than playing or still getting going, is started afresh)
        if (waiting && (waiting.state === 0 || waiting.state === 2)) { letAheadGo(channel); waiting = null; }
        if (waiting) { say((channel < 9 ? '0' : '') + (channel + 1)); bringOn(waiting, Math.max(150, wait * 1000), heat < 0.5); }
        else tune();
      }
      show();
      // the other channels: straight away if this one was going already, otherwise once it has got going
      arrangeAhead(undefined, going || waiting ? 300 : 2500);
      strays();
      watchTuning();
      // What the snow and the zigzags are drawn with takes a moment to make:
      // done once the set has glided into place, with the glass still dark.
      setTimeout(function () { if (on && !film) { makeFilm(); bend(); } }, 750);
      setTimeout(function () { if (on && !zigzags && !calm && !safari) makeZigzags(); }, 850);
      return;
    }
    clearTimeout(strayTimer);
    clearTimeout(rampTimer);
    clearTimeout(lightTimer);
    // off: the picture folds to a line and a dot before it goes dark (as
    // bright as it had got: one switched off still warming up is dimmer, one
    // that hadn't lit yet stays dark)
    box.style.setProperty('--off-from', box.classList.contains('lit') ? getComputedStyle(picture).opacity : '0');
    if (!quiet) powerSound(false);
    else { whineStop(); restSoon(); }   // (put away without a sound: the whistle goes too)
    show();
    box.classList.remove('lit');
    box.classList.add('closing');
    hissOn(false);
    tell('setVolume', 0);               // silent at once; it keeps playing while the picture folds, so no pause button
    switchedOff();
    // then the channel carries on out of sight, for when the set is switched back on
    offTimer = setTimeout(function () { box.classList.remove('closing'); stepAside(channel); tune(); }, 400);
  }
  // It can be dragged up and down the left edge (see leftDock at the top).
  hideButton.classList.add('dock-handle');
  var docked = { dragged: false };      // (no longer: it is never on the edge now)
  set.addEventListener('click', function (event) {
    if (docked.dragged) return;         // that was a drag, not a click
    if (!open) { open = true; }
    else if (event.target === hideButton && !app) { open = false; }
    else return;
    try { localStorage.setItem('tvOpen', open ? 'yes' : 'no'); } catch (e) {}
    show();
  });
  powerButton.addEventListener('click', function (event) {
    if (!open) return;
    event.stopPropagation();
    power(!on);
  });
  function step(by) {
    press();
    if (!on || !CHANNELS.length) return;
    var from = channel;
    channel = (channel + by + CHANNELS.length) % CHANNELS.length;
    try { localStorage.setItem('tvChannel', channel); } catch (e) {}
    announce();
    flipGlitch = Math.random() < 0.25;  // about one flip in four comes in poorly for a moment
    stepAside(from);
    var waiting = ahead[channel];
    // (one that has stopped, rather than playing or still getting going, is started afresh)
    if (waiting && (waiting.state === 0 || waiting.state === 2)) { letAheadGo(channel); waiting = null; }
    if (waiting) { say((channel < 9 ? '0' : '') + (channel + 1)); bringOn(waiting); }
    else tune();
    // the nearest channel on along the way it is going that isn't playing
    // yet is started at once, the rest a moment later (see arrangeAhead)
    var dir = by > 0 ? 1 : -1, first = (channel + dir + CHANNELS.length) % CHANNELS.length;
    for (var d = 1; d <= NEAR; d++) {
      var k = (channel + dir * d + CHANNELS.length) % CHANNELS.length;
      if (keepAhead(k) && !covered(k)) { first = k; break; }
    }
    arrangeAhead(first, 1000);
  }
  document.getElementById('tv-ch-up').addEventListener('click', function () { step(1); });
  document.getElementById('tv-ch-down').addEventListener('click', function () { step(-1); });
  function loud(by) {
    press();
    if (!on) return;
    clearTimeout(rampTimer);
    volume = Math.max(0, Math.min(100, volume + by));
    try { localStorage.setItem('tvVolume', volume); } catch (e) {}
    if (by > 0) soundBack();
    else tell('setVolume', volume);
    if (hissGain) { hissGain.gain.cancelScheduledValues(0); hissGain.gain.value = 0.12 * volume / 100; }
    var bars = Math.round(volume / 10);       // always ten places wide, so the letters stay put
    say('VOL ' + new Array(bars + 1).join('|') + new Array(11 - bars).join(' '), false, true);
  }
  document.getElementById('tv-vol-up').addEventListener('click', function () { loud(10); });
  document.getElementById('tv-vol-down').addEventListener('click', function () { loud(-10); });
  document.getElementById('tv-size').addEventListener('click', function () { big = !big; show(); setTimeout(leftDock.layout, 50); });

  // The enter screen switches the TV on as the visitor comes in.
  document.addEventListener('tv-start', function () {
    if (retired) return;
    open = true;
    show();
    power(true);
  });
  // Getting ready (see ahead) while the enter screen is up: from the moment
  // the page opens until the visitor comes in, for two minutes at most.
  function readyDone() {
    clearTimeout(readyTimer);
    if (!getReady) return;
    getReady = false;
    arrangeAhead();                     // (the others go, unless the set is on)
  }
  if (document.documentElement.classList.contains('gated') || app) {
    getReady = true;                    // (they start with the first show() below)
    readyTimer = setTimeout(readyDone, 120000);
    document.addEventListener('entered', readyDone);
  }
  // While a game is open the TV tucks itself in so it doesn't cover the game
  // (it keeps playing and can be slid out); afterwards it comes back.
  var wasOut = null;
  document.addEventListener('player-open', function () { if (wasOut === null) { wasOut = open; open = false; show(); } });
  document.addEventListener('player-close', function () { if (wasOut !== null) { open = wasOut; wasOut = null; show(); } });
  // ---- Out of the corner (main page). Pressing the glowing set in the
  // bottom right corner (#tv-logo) brings the TV out: it grows out of the
  // little set into a small window in the middle of the page, switched on,
  // with the channel's chat beside it (#tv-room; <html> gets tv-out). Made
  // bigger, the window fills the tab (tv-in) and the address becomes /tv/.
  // Closed, it shrinks back into the corner and goes off. The set never
  // moves in the page (that would restart its videos); it is laid over an
  // empty spot kept for it in the window (.centered), and glides with it.
  var root = document.documentElement;
  var logo = document.getElementById('tv-logo');
  var room = document.getElementById('tv-room');
  var win = room && room.querySelector('.tv-window');
  var chat = document.getElementById('chat');
  var spot = document.getElementById('tv-room-spot'), flyTimer = null, logoTimer = null;
  function place() {                    // over the spot kept for it
    if (!spot || !box.classList.contains('centered')) return;
    spot.style.width = set.offsetWidth + 'px';
    spot.style.height = set.offsetHeight + 'px';
    // (where the spot is laid out, not where it is drawn while the window
    // glides: it is placed in the window, and the window in #tv-room, which
    // fills the browser's window)
    var at = room.getBoundingClientRect();
    box.style.left = Math.round(at.left + room.clientLeft + win.offsetLeft + win.clientLeft + spot.offsetLeft - room.scrollLeft) + 'px';
    box.style.top = Math.round(at.top + room.clientTop + win.offsetTop + win.clientTop + spot.offsetTop - room.scrollTop) + 'px';
  }
  // glide something from where it was drawn (from: a box on the screen) to
  // where it is now; whole: keep its shape and fade in (growing out of the
  // little set)
  function fly(el, from, secs, whole) {
    el.style.transition = 'none';       // (where it is laid out, without any glide under way)
    el.style.transform = 'none';
    var to = el.getBoundingClientRect();
    if (!from || !to.width || !to.height) return;
    var sx = from.width / to.width, sy = whole ? sx : from.height / to.height;
    var dx = from.left + from.width / 2 - (to.left + to.width / 2);
    var dy = from.top + from.height / 2 - (to.top + to.height / 2);
    el.style.transition = 'none';
    el.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ')';
    if (whole) el.style.opacity = '0';
    void el.offsetWidth;
    el.style.transition = 'transform ' + secs + 's cubic-bezier(0.2, 0.75, 0.25, 1), opacity ' + (secs * 0.4).toFixed(2) + 's ease-out';
    el.style.transform = '';
    el.style.opacity = '';
    setTimeout(function () { if (!el.style.transform) el.style.transition = ''; }, secs * 1000 + 50);
  }
  // the little set in the corner swells into the TV and fades as the TV
  // grows out of it (a copy of it does: the real one waits, hidden, for the
  // TV to come back to it)
  function morph(to) {
    if (!logo || !logo.animate) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var from = logo.getBoundingClientRect();
    if (!from.width || !to.width) return;
    var ghost = logo.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.removeAttribute('href');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = 'tv-logo-ghost';
    ghost.style.left = from.left + 'px';
    ghost.style.top = from.top + 'px';
    ghost.style.width = from.width + 'px';
    ghost.style.height = from.height + 'px';
    document.body.appendChild(ghost);
    var k = Math.min(to.width / from.width, to.height / from.height);
    var dx = to.left + to.width / 2 - (from.left + from.width / 2);
    var dy = to.top + to.height / 2 - (from.top + from.height / 2);
    var glide = ghost.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translate(' + (dx * 0.35).toFixed(1) + 'px, ' + (dy * 0.35).toFixed(1) + 'px) scale(' + (1 + (k - 1) * 0.3).toFixed(3) + ')', opacity: 0.9, offset: 0.3 },
      { transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')', opacity: 0 }
    ], { duration: 700, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    glide.onfinish = glide.oncancel = function () { ghost.remove(); };
    setTimeout(function () { ghost.remove(); }, 1200);
  }
  function mode() { return root.classList.contains('tv-in') ? 'big' : root.classList.contains('tv-out') ? 'small' : ''; }
  // to: 'small' or 'big'
  // the page behind is out of reach while the window is up (Tab stays in it)
  function shut(yes) {
    [].forEach.call(document.querySelectorAll('main, footer, #radio, #tv-logo, #lock-again'), function (el) { el.inert = yes; });
    if (logo) logo.inert = yes || root.classList.contains('tv-out');   // (the little set is the TV now)
  }
  function goTo(to) {
    if (app || !room) return;
    if (root.classList.contains('tv-leaving')) {   // (wanted back as it was going: it turns round)
      clearTimeout(logoTimer);
      root.classList.remove('tv-leaving');
      if (on && !muted) tell('setVolume', volume);
      if (mode() === to) root.classList.remove('tv-out');      // (so it comes back to the same place)
    }
    if (mode() === to) return;
    var fresh = retired;
    var from = fresh ? (logo && logo.getBoundingClientRect()) : set.getBoundingClientRect();
    var chatFrom = fresh ? null : chat.getBoundingClientRect();
    clearTimeout(logoTimer);
    clearTimeout(flyTimer);
    if (fresh) {
      retired = false;
      box.hidden = false;
    }
    open = true;
    root.classList.add('tv-out');
    shut(to === 'big');                 // (small, it floats over the page, which stays usable)
    root.classList.toggle('tv-in', to === 'big');
    box.classList.add('centered');
    box.classList.toggle('room', to === 'big');
    var grow = document.getElementById('tv-grow');
    grow.setAttribute('aria-expanded', to === 'big');
    grow.textContent = to === 'big' ? '\u2921 smaller' : '\u2922 bigger';
    document.getElementById('tv-leave').textContent = to === 'big' ? '\u2039 main page' : '\u2715 close';
    place();
    if (fresh) {                        // (where the set is laid out, to swell the little one to)
      set.style.transition = 'none';
      set.style.transform = 'none';
      morph(set.getBoundingClientRect());
    }
    fly(set, from, fresh ? 0.7 : 0.55, fresh);
    if (fresh) fly(chat, from, 0.75, true);
    else fly(chat, chatFrom, 0.55);
    show();
    if (fresh) { document.dispatchEvent(new Event('tv-out')); if (!on) power(true); }
    document.dispatchEvent(new Event('tv-room'));       // (the chat joins: see tv/chat.js)
    if (fresh) setTimeout(function () { if (mode()) document.getElementById('tv-grow').focus({ preventScroll: true }); }, 50);
  }
  // Put away: the set (still playing, if it is on) shrinks and flies into
  // the glowing set in the corner, its sound dying away, and the little set
  // flares as it lands. Then it is switched off, quietly, and every channel
  // let go.
  function toLogo() {
    if (retired) return;
    root.classList.add('tv-leaving');               // (the backdrop fades as it goes)
    document.dispatchEvent(new Event('tv-room'));
    if (!logo || box.hidden) { retire(); return; }
    if (!root.classList.contains('tv-in')) logo.inert = false;   // (the little set is back: it can be pressed again)
    // (where the little set will be once it has shrunk back from the size it
    // was hidden at)
    logo.style.transition = 'none';
    logo.style.transform = 'none';
    var to = logo.getBoundingClientRect();
    logo.style.transform = '';
    void logo.offsetWidth;
    logo.style.transition = '';
    [set, chat].forEach(function (el) {
      // (measured where it is laid out, not where a glide still under way
      // draws it; it carries on from where it is drawn)
      var now = getComputedStyle(el).transform;
      el.style.transition = 'none';
      el.style.transform = 'none';
      var lay = el.getBoundingClientRect();
      el.style.transform = now;
      void el.offsetWidth;
      var dx = to.left + to.width / 2 - (lay.left + lay.width / 2);
      var dy = to.top + to.height / 2 - (lay.top + lay.height / 2);
      var k = Math.max(0.02, to.width / lay.width);
      el.style.transition = 'transform 0.8s cubic-bezier(0.6, 0, 0.3, 1), opacity 0.3s ease-in 0.5s';
      el.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
      el.style.opacity = '0';
    });
    if (on && !muted) [0.6, 0.3, 0].forEach(function (part, i) {
      setTimeout(function () { if (root.classList.contains('tv-leaving')) tell('setVolume', Math.round(volume * part)); }, 220 * (i + 1));
    });
    clearTimeout(logoTimer);
    logoTimer = setTimeout(function () {
      retire();
      logo.classList.remove('catch');
      void logo.offsetWidth;
      logo.classList.add('catch');
      setTimeout(function () { logo.classList.remove('catch'); }, 1000);
      logo.focus({ preventScroll: true });
      if (/^\/tv\/?$/.test(location.pathname)) goTo('big');    // (Forward pressed on the way)
    }, 800);
  }
  function retire() {
    clearTimeout(logoTimer);
    clearTimeout(flyTimer);
    retired = true;
    root.classList.remove('tv-out', 'tv-in', 'tv-leaving');
    shut(false);
    box.classList.remove('centered', 'room');
    box.style.left = box.style.top = '';
    if (on) power(false, true);
    box.hidden = true;
    set.style.transition = set.style.transform = set.style.opacity = '';
    if (chat) chat.style.transition = chat.style.transform = chat.style.opacity = '';
    arrangeAhead();                     // (every channel goes: see keepAhead)
    document.dispatchEvent(new Event('tv-away'));     // (the radio comes back, if the TV stopped it)
  }
  // the address follows: /tv/ with the window filling the tab, back to
  // where it was otherwise
  var before = null, backPending = false;
  function addressFor(to) {
    if (!history.pushState) return;
    var inRoom = /^\/tv\/?$/.test(location.pathname);
    if (to === 'big' && !inRoom) { before = location.pathname + location.search + location.hash; history.pushState({ tv: 'big' }, '', '/tv/'); }
    if (to !== 'big' && inRoom) {
      if (backPending) return;
      if (history.state && history.state.tv === 'big') { backPending = true; history.back(); }
      else history.replaceState(null, '', before || '/');
    }
  }
  function away() { if (mode()) { addressFor(''); toLogo(); } }
  if (!app && room) {
    if (logo) logo.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;   // (a new tab: its own page)
      event.preventDefault();
      if (mode() === 'small' && !root.classList.contains('tv-leaving')) away();     // (pressed again: back it goes)
      else goTo('small');
    });
    document.getElementById('tv-grow').addEventListener('click', function () {
      var to = mode() === 'big' ? 'small' : 'big';
      addressFor(to);
      goTo(to);
    });
    document.getElementById('tv-leave').addEventListener('click', away);
    room.addEventListener('click', function (event) { if (event.target === room && mode() === 'small') away(); });   // (a click beside it)
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !mode() || root.classList.contains('tv-leaving') || document.querySelector('dialog[open]')) return;
      if (mode() === 'big') { addressFor('small'); goTo('small'); }
      else away();
    });
    window.addEventListener('popstate', function () {
      backPending = false;
      if (root.classList.contains('tv-leaving')) return;
      var inRoom = /^\/tv\/?$/.test(location.pathname);
      if (inRoom && mode() !== 'big') goTo('big');
      else if (!inRoom && mode() === 'big') goTo('small');
    });
    window.addEventListener('resize', place);
    if (window.ResizeObserver) { new ResizeObserver(place).observe(set); new ResizeObserver(place).observe(win); }
    room.addEventListener('scroll', place, true);
    // locked again: straight back into the corner, no show
    document.addEventListener('locked', function () { if (mode()) addressFor(''); retire(); });
  }
  show();
})();
