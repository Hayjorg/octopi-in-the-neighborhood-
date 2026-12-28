// Octopi in the Neighborhood: trays. Each string is a row; the first row is the far end of the tray.
// #  floor      S  start      G  goal (the open clam)      o  pearl on floor
// C  checkpoint B  bumper post on floor                     W  wall block
// (space) open water: roll off here and you fall
export const LEVELS = [
  {
    name: 'Coral cul-de-sac',
    time: 60,
    rows: [
      '  ###  ',
      '  #G#  ',
      '  ###  ',
      ' #o#o# ',
      ' ##### ',
      '  #C#  ',
      ' ##### ',
      ' #o#o# ',
      '  ###  ',
      '  #S#  ',
      '  ###  ',
    ],
  },
  {
    name: 'Mailbox pier',
    time: 60,
    rows: [
      '  ###  ',
      '  #G#  ',
      '  #o#  ',
      '   #   ',
      '   #   ',
      '   o   ',
      '   #   ',
      ' ##C## ',
      ' #B#B# ',
      ' ##o## ',
      '   #   ',
      '   #   ',
      '  ###  ',
      '  #S#  ',
      '  ###  ',
    ],
  },
  {
    name: 'Old wreck block',
    time: 90,
    rows: [
      'WWWWWWWWW',
      'WG##o###W',
      'W      #W',
      'W      #W',
      'W####C##W',
      'W#      W',
      'W#      W',
      'W###o###W',
      'W      #W',
      'WS#####oW',
      'WWWWWWWWW',
    ],
  },
];
