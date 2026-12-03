const TITLES = { tomorrow: '내일', next7: '다음 7일', all: '모든 할 일' } as const
export function TaskListScreen({ preset }: { preset: keyof typeof TITLES }) {
  return <section class="screen"><header class="screen-head"><h1>{TITLES[preset]}</h1></header></section>
}
