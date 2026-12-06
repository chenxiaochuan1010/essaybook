import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { documentTitle, formatDateLong, formatMoney } from '../lib/format';
import { coverTone } from '../lib/visual';
import { CoverMotif, SparkleIcon } from '../components/Doodles';

/**
 * 成品页：一本摊开的彩色作文本。
 * 第一次从修订页过来时，封面合着出现、翻开，正文一页页浮现，
 * 最后把稿费单轻轻放到桌上。
 */
export function FinishPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const documentQuery = useQuery({
    queryKey: ['document', id],
    queryFn: () => api.getDocument(id!),
    enabled: Boolean(id),
  });
  const document = documentQuery.data?.document;

  const statsQuery = useQuery({
    queryKey: ['stats'],
    queryFn: api.stats,
    enabled: document?.status === 'final',
  });

  const [celebrating, setCelebrating] = useState(() => {
    const requested = Boolean(
      (location.state as { celebrate?: boolean } | null)?.celebrate,
    );
    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    return requested && !prefersReduced;
  });

  const paragraphs = useMemo(
    () => (document?.content ?? '').split('\n'),
    [document?.content],
  );

  useEffect(() => {
    if (!celebrating || documentQuery.isLoading) return;

    if (paragraphs.length === 0) {
      setCelebrating(false);
      return;
    }

    const timer = window.setTimeout(() => setCelebrating(false), 3600);
    return () => window.clearTimeout(timer);
  }, [celebrating, documentQuery.isLoading, paragraphs.length]);

  useEffect(() => {
    if (!location.state) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const reopen = useMutation({
    mutationFn: () => api.reopenDocument(id!),
    onSuccess: (data) => {
      queryClient.setQueryData(['document', id], data);
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      navigate(`/doc/${id}`);
    },
  });

  if (documentQuery.isLoading) {
    return <div className="page-state">正在打开成品…</div>;
  }

  if (documentQuery.isError || !document) {
    return (
      <div className="page">
        <div className="panel error-panel">
          <strong>找不到这篇作文</strong>
          <p>{(documentQuery.error as Error)?.message ?? '它可能已经被删除了。'}</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            回到书架
          </button>
        </div>
      </div>
    );
  }

  if (document.status !== 'final') {
    return (
      <div className="page">
        <div className="panel empty-panel">
          <h2>
            {document.status === 'in_review' ? '还在等爸妈修订' : '还不是成品'}
          </h2>
          <p>
            {document.status === 'in_review'
              ? '处理完修订建议后，就可以生成成品了。'
              : '先写完作文、处理完修订建议，再来生成成品吧。'}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/doc/${document.id}`)}
          >
            回到作文
          </button>
        </div>
      </div>
    );
  }

  const publishedAt = document.publishedAt ?? document.updatedAt;
  const rate = statsQuery.data?.stats.rateCentsPerChar ?? 1;
  const feeCents = document.publishFeeCents ?? document.wordCount.chars * rate;
  const todayFee = statsQuery.data?.stats.today.feeCents ?? feeCents;
  const todayPieces = statsQuery.data?.stats.today.pieces;
  const cover = coverTone(document.id);
  const publishNumber = document.publishNumber ?? 1;
  const title = documentTitle(document.title);

  return (
    <div
      className={`finish-page cover-${cover} ${celebrating ? 'is-celebrating' : ''}`}
    >
      <div className="finish-stage">
        <div className="finish-book">
          <div className="finish-cover-side" aria-hidden="true">
            <span className="finish-cover-spine" />
            <span className="finish-cover-side-brand">作文本</span>
            <span className="finish-cover-emblem">
              <CoverMotif tone={cover} />
            </span>
            <span className="finish-foil">
              <SparkleIcon />
              完稿
            </span>
            <span className="finish-cover-side-number">第 {publishNumber} 篇</span>
          </div>

          <div className="finish-paper">
            <article className="finished-sheet">
              <header className="sheet-header">
                <span className="sheet-kicker">成 品</span>
                <h1 className="sheet-title">{title}</h1>
                <p className="sheet-meta">
                  {document.ownerName} · {formatDateLong(publishedAt)} ·{' '}
                  {document.wordCount.chars} 字
                </p>
              </header>

              <div className="sheet-rule" />

              <div className="sheet-body">
                {paragraphs.map((paragraph, index) => (
                  <p
                    className="sheet-paragraph"
                    key={`${index}-${paragraph.slice(0, 8)}`}
                    style={
                      {
                        '--line-index': Math.min(index, 12),
                      } as CSSProperties
                    }
                  >
                    {paragraph || ' '}
                  </p>
                ))}
              </div>

              <footer className="sheet-footer">
                <SparkleIcon className="sheet-footer-sparkle" />
                作文本 · 第 {publishNumber} 篇
              </footer>
            </article>
          </div>

          {celebrating && (
            <div className="finish-cover-overlay" aria-hidden="true">
              <div className="finish-cover-face">
                <span className="finish-cover-spine" />
                <span className="finish-cover-brand">作文本</span>
                <h2 className="finish-cover-title">{title}</h2>
                <span className="finish-cover-motif">
                  <CoverMotif tone={cover} />
                </span>
                <span className="finish-foil finish-foil-cover">
                  <SparkleIcon />
                  完稿
                </span>
                <span className="finish-cover-meta">
                  {document.ownerName} · {document.wordCount.chars} 字
                </span>
              </div>
              <div className="finish-cover-inside">
                <span className="finish-cover-inside-mark">作</span>
                <span className="finish-cover-inside-note">
                  写完了，真了不起。
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {!celebrating && (
        <>
          <div className="fee-card" aria-live="polite">
            <div className="fee-main">
              <span>本篇稿费</span>
              <strong>{formatMoney(feeCents)}</strong>
              <em>
                {document.wordCount.chars} 字 × {rate} 分
              </em>
            </div>
            <div className="fee-today">
              <span>今日合计</span>
              <strong>{formatMoney(todayFee)}</strong>
              <em>
                {todayPieces === undefined ? '正在结算…' : `${todayPieces} 篇完稿`}
              </em>
            </div>
          </div>

          <div className="finish-actions">
            <button className="btn btn-primary" onClick={() => window.print()}>
              打印 / 存为 PDF
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => reopen.mutate()}
              disabled={reopen.isPending}
            >
              {reopen.isPending ? '正在解锁…' : '继续修改'}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => navigate(`/doc/${document.id}/history`)}
            >
              版本记录
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('/')}>
              返回书架
            </button>
          </div>
        </>
      )}

      {reopen.isError && (
        <div className="inline-error">{(reopen.error as Error).message}</div>
      )}

      {celebrating && (
        <button className="skip-animation" onClick={() => setCelebrating(false)}>
          跳过动画
        </button>
      )}
    </div>
  );
}
