import { FormEvent, useState } from 'react';
import { ActionButton, PageLoading, WaitProgress } from '../components/Progress';
import { Link } from 'react-router-dom';
import type { BlogPost } from '../api/contracts';
import { useAuth } from '../auth/AuthContext';
import MarkdownArticle from '../components/MarkdownArticle';
import { useAsync } from '../hooks/useAsync';

const blankPost = { slug: '', title: '', summary: '', body: '', state: 'DRAFT' as const };

export default function BlogManagePage() {
  const { api } = useAuth();
  const [draft, setDraft] = useState(blankPost);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const access = useAsync(
    (signal) => api.request<{ can_publish: boolean }>('/api/v1/blog/author-access', { signal }),
    [api],
  );
  const posts = useAsync(
    (signal) =>
      access.data?.can_publish
        ? api.request<BlogPost[]>('/api/v1/blog/team/posts', { signal })
        : Promise.resolve([]),
    [api, access.data?.can_publish],
  );

  if (access.loading) return <PageLoading label="Checking author access…" inline />;
  if (access.error) {
    return (
      <div className="page blog-manage">
        <div className="page-heading">
          <div>
            <p className="eyebrow">DavDeploy journal</p>
            <h1>Could not verify author access</h1>
          </div>
        </div>
        <section className="panel" aria-labelledby="blog-access-error">
          <div className="notice notice-error" role="alert">
            <p id="blog-access-error">
              We could not check your publishing access. Check your connection and try again.
            </p>
          </div>
          <button className="button button-secondary" type="button" onClick={access.reload}>
            Try again
          </button>
          <Link className="button button-quiet" to="/overview">
            Return to workspace
          </Link>
        </section>
      </div>
    );
  }
  if (!access.data?.can_publish) {
    return (
      <div className="page blog-manage">
        <div className="page-heading">
          <div>
            <p className="eyebrow">DavDeploy journal</p>
            <h1>Blog author access required</h1>
          </div>
        </div>
        <section className="panel" aria-labelledby="blog-author-access-required">
          <p id="blog-author-access-required">
            Your workspace account is not authorized to publish to the DavDeploy journal. Contact
            your workspace administrator if you believe this is incorrect.
          </p>
          <Link className="button button-secondary" to="/blog">
            View the public blog
          </Link>
          <Link className="button button-quiet" to="/overview">
            Return to workspace
          </Link>
        </section>
      </div>
    );
  }
  const value = editing ? { ...editing, state: editing.state ?? 'DRAFT' } : draft;
  const setValue = (key: keyof typeof blankPost, next: string) => {
    if (editing) setEditing({ ...editing, [key]: next });
    else setDraft({ ...draft, [key]: next } as typeof blankPost);
  };
  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    setBusy(true);
    const payload = { ...value, state: value.state as 'DRAFT' | 'PUBLISHED' };
    try {
      await api.request(
        editing ? `/api/v1/blog/team/posts/${editing.id}` : '/api/v1/blog/team/posts',
        {
          method: editing ? 'PATCH' : 'POST',
          body: payload,
          retrySafe: false,
        },
      );
      setDraft(blankPost);
      setEditing(null);
      setMessage(editing ? 'Post updated.' : 'Post saved.');
      posts.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The post could not be saved.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page blog-manage">
      <div className="page-heading">
        <div>
          <p className="eyebrow">DavDeploy journal</p>
          <h1>Publish a note</h1>
          <p>Posts stay draft until you choose Published.</p>
        </div>
      </div>
      <form className="panel form-grid" onSubmit={(event) => void save(event)}>
        <label>
          Title
          <input
            value={value.title}
            onChange={(event) => setValue('title', event.target.value)}
            required
            maxLength={180}
          />
        </label>
        <label>
          URL slug
          <input
            value={value.slug}
            onChange={(event) => setValue('slug', event.target.value)}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
          />
        </label>
        <label>
          Summary
          <textarea
            value={value.summary}
            onChange={(event) => setValue('summary', event.target.value)}
            required
            maxLength={360}
          />
        </label>
        <div className="blog-markdown-editor">
          <label htmlFor="blog-article-body">Article body (Markdown)</label>
          <p className="blog-markdown-help" id="blog-markdown-help">
            Use # for a section heading, ## for a subheading, **bold** for emphasis, and - for a
            list. Your post title is shown above the article.
          </p>
          <div className="blog-markdown-columns">
            <textarea
              id="blog-article-body"
              aria-describedby="blog-markdown-help"
              value={value.body}
              onChange={(event) => setValue('body', event.target.value)}
              required
              maxLength={40000}
              rows={14}
            />
            <section
              className="blog-markdown-preview"
              aria-labelledby="blog-markdown-preview-heading"
            >
              <h2 id="blog-markdown-preview-heading">Preview</h2>
              {value.body.trim() ? (
                <div className="blog-markdown-preview-body">
                  <MarkdownArticle source={value.body} />
                </div>
              ) : (
                <p>Start typing to see your article preview.</p>
              )}
            </section>
          </div>
        </div>
        <label>
          Visibility
          <select value={value.state} onChange={(event) => setValue('state', event.target.value)}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
          </select>
        </label>
        <div>
          <ActionButton className="button button-primary" type="submit" busy={busy}>
            {editing ? 'Update post' : 'Save post'}
          </ActionButton>
          {editing ? (
            <button className="button button-quiet" type="button" onClick={() => setEditing(null)}>
              Cancel edit
            </button>
          ) : null}
        </div>
        {message ? <p role="status">{message}</p> : null}
      </form>
      <section className="panel">
        <h2>Your posts</h2>
        <WaitProgress active={posts.loading} label="Loading posts…" />
        {posts.data?.map((post) => (
          <article className="blog-manage-item" key={post.id}>
            <div>
              <strong>{post.title}</strong>
              <p>{post.state === 'PUBLISHED' ? 'Published' : 'Draft'}</p>
            </div>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setEditing(post)}
            >
              Edit
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
