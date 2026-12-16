import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { PersonalPostCard } from '../components/PersonalPostCard'
import { usePostDetail } from '../hooks/usePostDetail'

export function PostDetailPage() {
  const { postId } = useParams()
  return <PostDetail key={postId} postId={postId ?? ''} />
}

function PostDetail({ postId }: { postId: string }) {
  const { t } = useTranslation('social')
  const { state, retry, changePost } = usePostDetail(postId)
  usePageTitle(t('postComments.postTitle'))

  return <>
    <h1 className="sr-only">{t('postComments.postTitle')}</h1>
    {state.status === 'loading' && <p className="feed-card feed-empty" role="status">{t('postComments.loadingPost')}</p>}
    {state.status === 'notFound' && <p className="feed-card feed-empty" role="status">{t('postComments.notFound')}</p>}
    {state.status === 'error' && <div className="feed-card feed-empty">
      <p role="alert">{t('postComments.postError')}</p>
      <button type="button" className="feed-primary" onClick={retry}>{t('personalProfile.retry')}</button>
    </div>}
    {state.status === 'ready' && <PersonalPostCard post={state.post} linkAuthor initialCommentsOpen onChange={changePost} />}
    <Link to="/home" className="feed-side-link">{t('nav.feed')}</Link>
  </>
}
