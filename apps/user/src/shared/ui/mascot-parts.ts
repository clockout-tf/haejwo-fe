/**
 * 시안 5(하늘·주황) 서브 띠 고양이: 몸(-base 그림)은 가만히 두고 조각만 움직인다.
 * 위치·크기는 몸 그림 크기에 대한 비율, 움직임 이름은 app/member-shell.css 의 hz-p* 이다.
 */
export type MascotPart = {
  src: string;
  left: string;
  top: string;
  width: string;
  origin: string;
  move: string;
};
export const layeredMascots: Record<string, { parts: MascotPart[]; glints: [string, string][] }> = {
  'cat-relax': {
    parts: [
      {
        src: 'cat-relax-note',
        left: '80.00%',
        top: '16.71%',
        width: '13.81%',
        origin: '30.0% 95.0%',
        move: 'hz-psway 1.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-relax-puff',
        left: '9.29%',
        top: '31.92%',
        width: '14.05%',
        origin: '50.0% 50.0%',
        move: 'hz-ppuff 2.4s ease-in-out 0s infinite',
      },
    ],
    glints: [],
  },
  'cat-deadline': {
    parts: [
      {
        src: 'cat-deadline-mk1',
        left: '77.86%',
        top: '20.25%',
        width: '17.38%',
        origin: '20.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-deadline-mk2',
        left: '4.29%',
        top: '24.20%',
        width: '16.43%',
        origin: '80.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out .8s infinite',
      },
      {
        src: 'cat-deadline-eye1',
        left: '35.71%',
        top: '47.16%',
        width: '9.52%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-deadline-eye2',
        left: '56.43%',
        top: '46.17%',
        width: '9.29%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
    ],
    glints: [
      ['41.7%', '49.6%'],
      ['61.8%', '48.5%'],
    ],
  },
  'cat-question': {
    parts: [
      {
        src: 'cat-question-qm',
        left: '78.10%',
        top: '6.96%',
        width: '20.48%',
        origin: '50.0% 85.0%',
        move: 'hz-ppulse 1.4s ease-in-out 0s infinite',
      },
      {
        src: 'cat-question-ln',
        left: '8.10%',
        top: '17.78%',
        width: '13.33%',
        origin: '80.0% 80.0%',
        move: 'hz-pwig .9s ease-in-out 0s infinite',
      },
      {
        src: 'cat-question-eye1',
        left: '38.81%',
        top: '40.98%',
        width: '9.05%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-question-eye2',
        left: '58.57%',
        top: '37.63%',
        width: '9.29%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
    ],
    glints: [
      ['44.6%', '43.5%'],
      ['63.9%', '40.4%'],
    ],
  },
  'cat-upload': {
    parts: [
      {
        src: 'cat-upload-st1',
        left: '8.33%',
        top: '32.90%',
        width: '10.71%',
        origin: '50.0% 50.0%',
        move: 'hz-pspin 3s ease-in-out 0s infinite',
      },
      {
        src: 'cat-upload-st2',
        left: '4.76%',
        top: '45.17%',
        width: '10.24%',
        origin: '50.0% 50.0%',
        move: 'hz-pspin 4.2s ease-in-out -1s infinite',
      },
      {
        src: 'cat-upload-mk',
        left: '83.33%',
        top: '21.15%',
        width: '14.52%',
        origin: '20.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-upload-eye1',
        left: '38.33%',
        top: '39.16%',
        width: '7.86%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-upload-eye2',
        left: '55.24%',
        top: '38.38%',
        width: '8.10%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
    ],
    glints: [
      ['43.2%', '40.7%'],
      ['60.2%', '39.8%'],
    ],
  },
  'cat-hello': {
    parts: [
      {
        src: 'cat-hello-hand',
        left: '2.14%',
        top: '29.40%',
        width: '25.48%',
        origin: '38.3% 84.8%',
        move: 'hz-pwave 1.3s ease-in-out 0s infinite',
      },
      {
        src: 'cat-hello-mk',
        left: '72.86%',
        top: '6.03%',
        width: '22.86%',
        origin: '10.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-hello-ln',
        left: '6.43%',
        top: '18.09%',
        width: '15.00%',
        origin: '90.0% 90.0%',
        move: 'hz-pwig .9s ease-in-out 0s infinite',
      },
      {
        src: 'cat-hello-eye1',
        left: '37.38%',
        top: '37.94%',
        width: '9.29%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-hello-eye2',
        left: '57.86%',
        top: '40.95%',
        width: '9.29%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
    ],
    glints: [
      ['43.4%', '40.8%'],
      ['63.5%', '43.7%'],
    ],
  },
  'cat-review': {
    parts: [
      {
        src: 'cat-review-mk1',
        left: '6.90%',
        top: '20.15%',
        width: '16.43%',
        origin: '80.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-review-mk2',
        left: '78.10%',
        top: '19.13%',
        width: '15.95%',
        origin: '20.0% 90.0%',
        move: 'hz-ppop 1.6s ease-in-out .8s infinite',
      },
      {
        src: 'cat-review-ln',
        left: '78.33%',
        top: '63.27%',
        width: '8.10%',
        origin: '20.0% 90.0%',
        move: 'hz-pwig .9s ease-in-out 0s infinite',
      },
      {
        src: 'cat-review-ln2',
        left: '15.95%',
        top: '63.52%',
        width: '7.86%',
        origin: '80.0% 90.0%',
        move: 'hz-pwig .9s ease-in-out .45s infinite',
      },
      {
        src: 'cat-review-eye1',
        left: '35.00%',
        top: '41.33%',
        width: '10.24%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
      {
        src: 'cat-review-eye2',
        left: '57.86%',
        top: '41.07%',
        width: '9.76%',
        origin: '50.0% 50.0%',
        move: 'hz-peye 2.6s ease-in-out 0s infinite',
      },
    ],
    glints: [
      ['41.2%', '44.4%'],
      ['63.9%', '44.0%'],
    ],
  },
};
