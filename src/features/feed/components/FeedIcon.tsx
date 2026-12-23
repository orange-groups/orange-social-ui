const paths = {
  like: 'M3 10h4v11H3zM7 11l4-5 1-4c3 0 4 2 3 6h4a2 2 0 0 1 2 2.4l-1.7 8A3 3 0 0 1 16.4 21H7',
  more: 'M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0m7 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0m7 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  edit: 'm4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5ZM14 6l4 4',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  profile: 'M15.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  chat: 'M21 11.5a9 9 0 0 1-9 9 11 11 0 0 1-4-.8L3 21l1.2-5A9 9 0 1 1 21 11.5ZM8 10h8m-8 4h5',
  send: 'M21 3 3 10l7.5 3.5L14 21 21 3Zm0 0L10.5 13.5',
  smile: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8.5 9.5h.01m6.99 0h.01M8 14a4.5 4.5 0 0 0 8 0',
  expand: 'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',
  minimize: 'M5 12h14',
  back: 'M20 12H4m7-7-7 7 7 7',
  refresh: 'M20 10a8 8 0 1 0-.9 6M20 4v6h-6',
 home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 friends: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8m6 10v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 save: 'M5 3h14v18l-7-4-7 4Z', search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  comment: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l1.6-4.5A8.5 8.5 0 1 1 21 11.5Z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
 share: 'm18 8-6-5-6 5m6-5v12M5 12H3v9h18v-9h-2',
 photo: 'M3 3h18v18H3Zm0 13 5-5 4 4 3-3 6 6M16 7h.01', plus:'M12 5v14M5 12h14',
 arrow:'M5 12h14m-6-6 6 6-6 6', close:'m6 6 12 12M6 18 18 6', leaf:'M20 3C7 2 1 9 6 17s16 2 14-14ZM5 21 16 9', globe:'M21 12H3m9-9c5 5 5 13 0 18-5-5-5-13 0-18m9 9a9 9 0 1 1-18 0 9 9 0 0 1 18 0', logout:'M9 3H3v18h6m0-9h12m-5-5 5 5-5 5', check:'m5 12 4 4L19 6'
}
export type FeedIconName = keyof typeof paths
export function FeedIcon({ name }: { name: FeedIconName }) { return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg> }
