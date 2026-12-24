import { Fragment, type ReactNode } from 'react';
import { excerpt } from '../search';
import { siteUrl } from '../site';
import { strings } from '../strings';
import type { Artifact, ArtifactType, CatalogData, McpServer, PageData, PluginAccess, RenderedDocument } from '../types';
import { Header, SearchLink } from './Header';
import { TypeIcon } from './Icon';
import { InstallBox } from './InstallBox';

const VISIBLE_FILES = 9;
const VISIBLE_SCRIPTS = 5;
const CONTENT_TYPES = ['agent', 'skill', 'command', 'mcp'] as const satisfies ArtifactType[];

interface ArtifactPageProps {
  artifact: Artifact;
  page: PageData;
  catalog: CatalogData;
  /** Page of the plugin that contains the artifact; the same page for a plugin. */
  pluginPage: PageData;
}

export function ArtifactPage({ artifact, page, catalog, pluginPage }: ArtifactPageProps) {
  const byId = new Map(catalog.artifacts.map((a) => [a.id, a]));
  const isPlugin = artifact.type === 'plugin';
  return (
    <>
      <Header marketplace={catalog.marketplace} corner={<SearchLink />}>
        <div className="title">
          <div className="title-type">
            <TypeIcon type={artifact.type} />
            <span className="strong">{strings.typeOne(artifact.type)}</span>
            {!isPlugin && <span>{strings.card.in('')}<PluginLink name={artifact.plugin} catalog={catalog} /></span>}
            {artifact.external && <span>{strings.card.external}</span>}
          </div>
          <h1 className="title-name">{artifact.name}</h1>
          <p className="title-description">{artifact.description}</p>
        </div>
      </Header>
      <main id="content" className="wrap page" tabIndex={-1}>
        <Install artifact={artifact} pluginPage={pluginPage} catalog={catalog} byId={byId} />
        <div className="page-columns">
          <div className="page-main">
            {isPlugin && <Access access={page.access ?? null} />}
            {isPlugin && (artifact.external ? <p>{strings.plugin.external}</p> : <Contents ids={page.contents ?? []} byId={byId} />)}
            {page.server && <ServerAccess server={page.server} />}
            {page.documents.map((document) => <Document key={document.file} document={document} />)}
          </div>
          <aside className="page-side">
            {page.details && <Details artifact={artifact} page={page} />}
            {artifact.type === 'agent' && <AgentAccess artifact={artifact} page={page} catalog={catalog} byId={byId} />}
            {page.allowedTools && <BeforeInstall artifact={artifact} tools={page.allowedTools} access={pluginPage.access ?? null} />}
            <Files page={page} external={artifact.external} />
          </aside>
        </div>
      </main>
    </>
  );
}

function Install({ artifact, pluginPage, catalog, byId }: {
  artifact: Artifact; pluginPage: PageData; catalog: CatalogData; byId: Map<string, Artifact>;
}) {
  const others = (pluginPage.contents ?? []).filter((id) => id !== artifact.id).map((id) => byId.get(id)!);
  const dependencies = pluginPage.details?.dependencies ?? [];
  const box = { plugin: artifact.plugin, repo: catalog.repo, marketplace: catalog.marketplace };
  return (
    <section className="install-section" aria-labelledby="install">
      <h2 id="install">{strings.install.title}</h2>
      {/* The only part of the page that needs JavaScript; entry-artifact.tsx takes it over. */}
      <div data-install={JSON.stringify(box)}><InstallBox {...box} /></div>
      {artifact.type !== 'plugin' && (
        <p>
          {strings.install.wholeBefore}<PluginLink name={artifact.plugin} catalog={catalog} />{strings.install.wholeAfter}
          {others.length === 0 ? strings.install.onlyOne(artifact.type) : (
            <>{strings.install.alsoGet}<Commas items={others.map((other) => <a key={other.id} href={siteUrl(other.path)}>{other.name}</a>)} />.</>
          )}
        </p>
      )}
      {dependencies.length > 0 && (
        <p>
          {strings.install.needs(dependencies.length)}
          <Commas items={dependencies.map(({ name, version, id }) => (
            <span key={name} className="mono">{id ? <a href={siteUrl(byId.get(id)!.path)}>{name}</a> : name}{version && ` ${version}`}</span>
          ))} />.
        </p>
      )}
    </section>
  );
}

function Access({ access }: { access: PluginAccess | null }) {
  const text = strings.access;
  if (!access) return <section id="access" className="section"><h2>{text.title}</h2><p>{text.unknown}</p></section>;
  const { hooks, scripts, mcpServers, commands, other } = access;
  if ([hooks, scripts, mcpServers, commands, other].every((items) => items.length === 0)) {
    return <section id="access" className="section"><h2>{text.title}</h2><p><strong>{text.nothing}</strong>{text.nothingNote}</p></section>;
  }
  return (
    <section id="access" className="section">
      <h2>{text.title}</h2>
      <div className="fact">
        <h3>{text.hooks(hooks.length)}</h3>
        {hooks.length > 0 && <HookTable hooks={hooks} />}
      </div>
      <div className="fact">
        <h3>{text.scripts(scripts.length)}</h3>
        <PathList paths={scripts} visible={VISIBLE_SCRIPTS} more={text.moreScripts} />
      </div>
      <div className="fact">
        <h3>{text.mcpServers}</h3>
        {mcpServers.length === 0 ? <p>{text.none}</p> : (
          <ul className="plain">
            {mcpServers.map((server) => (
              <li key={server.name}>
                <span className="mono strong">{server.name}</span>: <Path text={server.run} />
                {server.env.length > 0 && <div className="muted">{text.env} <span className="mono">{strings.list(server.env)}</span></div>}
                {server.headers.length > 0 && <div className="muted">{text.headers} <span className="mono">{strings.list(server.headers)}</span></div>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="fact">
        <h3>{text.commands}</h3>
        {commands.length === 0 ? <p>{text.none}</p> : <PathList paths={commands} />}
      </div>
      {other.length > 0 && <div className="fact"><h3>{text.other}</h3><p>{strings.list(other)}</p></div>}
    </section>
  );
}

function HookTable({ hooks }: Pick<PluginAccess, 'hooks'>) {
  const text = strings.access;
  const all = (event: string) => hooks.every((hook) => hook.event === event);
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={text.hooks(hooks.length)}>
      <table className="facts">
        <thead>
          <tr>
            <th scope="col">{text.event}</th>
            <th scope="col">{all('PreToolUse') ? text.before : all('PostToolUse') ? text.after : text.appliesTo}</th>
            <th scope="col">{text.command}</th>
          </tr>
        </thead>
        <tbody>
          {hooks.map((hook, i) => (
            <tr key={i}>
              <th scope="row">{hook.event}</th>
              <td>{hook.matcher.length > 0 ? <span className="mono">{strings.list(hook.matcher)}</span> : text.everything}</td>
              <td><Path text={hook.run} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ServerAccess({ server }: { server: McpServer }) {
  const text = strings.access;
  const names = (title: string, items: string[]) => items.length > 0 && (
    <div className="fact"><h3>{title}</h3><PathList paths={items} /><p className="muted">{text.namesOnly}</p></div>
  );
  return (
    <section className="section">
      <h2>{text.title}</h2>
      <div className="fact">
        <h3>{server.remote ? text.serverAddress : text.serverCommand}</h3>
        <p><Path text={server.run} /></p>
        <p className="muted">{server.remote ? text.serverRemote : text.serverLocal}</p>
      </div>
      {names(text.serverEnv, server.env)}
      {names(text.serverHeaders, server.headers)}
    </section>
  );
}

function Contents({ ids, byId }: { ids: string[]; byId: Map<string, Artifact> }) {
  if (ids.length === 0) return null;
  const items = ids.map((id) => byId.get(id)!);
  return (
    <section className="section">
      <h2>{strings.plugin.inside}</h2>
      {CONTENT_TYPES.map((type) => ({ type, own: items.filter((item) => item.type === type) })).filter(({ own }) => own.length > 0).map(({ type, own }) => (
        <Fragment key={type}>
          <h3>{strings.typeCount(type, own.length)}</h3>
          <ul className="contents">
            {own.map((item) => (
              <li key={item.id}>
                <span className="contents-name"><TypeIcon type={type} /><a href={siteUrl(item.path)}>{item.name}</a></span>
                <span className="contents-description">{firstSentence(item.description)}</span>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </section>
  );
}

function AgentAccess({ artifact, page, catalog, byId }: { artifact: Artifact; page: PageData; catalog: CatalogData; byId: Map<string, Artifact> }) {
  const text = strings.agent;
  const { tools = null, disallowedTools = [], skills = [], ignoredFields = [] } = page;
  const others = (installed: boolean) =>
    [...new Set(skills.flatMap((s) => (s.id && s.plugin !== artifact.plugin && s.installed === installed ? s.plugin : [])))];
  return (
    <>
      <SideSection title={text.tools}>
        {tools === null
          ? <p><strong>{text.allTools}</strong>{disallowedTools.length > 0 ? text.exceptNote : text.allToolsNote}</p>
          : tools.length === 0 ? <p>{text.noTools}</p> : <><PathList paths={tools} /><p>{text.onlyThese}</p></>}
        {disallowedTools.length > 0 && <>{tools !== null && <p>{text.except}</p>}<PathList paths={disallowedTools} /></>}
        {ignoredFields.length > 0 && (
          <p>
            {text.ignoredBefore}<span className="mono">{strings.list(ignoredFields)}</span>. <strong>{text.ignoredStrong(ignoredFields.length)}</strong>
            {text.ignoredAfter(ignoredFields.length)}
          </p>
        )}
      </SideSection>
      {skills.length > 0 && (
        <SideSection title={text.skills}>
          <ul className="plain">
            {skills.map((skill) => (
              <li key={skill.name}>
                {skill.id ? (
                  <><a className="mono" href={siteUrl(byId.get(skill.id)!.path)}>{skill.name}</a><br />{text.from}<PluginLink name={skill.plugin} catalog={catalog} /></>
                ) : (
                  <><span className="mono">{skill.name}</span><br />{text.unavailable}</>
                )}
              </li>
            ))}
          </ul>
          {others(true).length > 0 && <p>{text.installedWith(others(true), artifact.plugin)}</p>}
          {others(false).length > 0 && <p>{text.installedSeparately(others(false))}</p>}
        </SideSection>
      )}
    </>
  );
}

function BeforeInstall({ artifact, tools, access }: { artifact: Artifact; tools: string[]; access: PluginAccess | null }) {
  const text = strings.skill;
  const facts: ReactNode[] = access ? [
    access.hooks.length > 0 && <>{text.pluginRuns}<strong>{strings.access.hooks(access.hooks.length)}</strong></>,
    access.scripts.length > 0 && <>{text.pluginBundles}<strong>{strings.access.scripts(access.scripts.length)}</strong></>,
    access.mcpServers.length > 0 && <>{text.pluginStarts}<strong>{strings.typeCount('mcp', access.mcpServers.length)}</strong></>,
    access.commands.length > 0 && <>{text.pluginAdds}<strong>{text.commands(access.commands.length)}</strong></>,
  ].filter(Boolean) : [];
  return (
    <SideSection title={text.before}>
      {tools.length > 0 ? <><p>{text.allowed(artifact.type)}</p><PathList paths={tools} /></> : <p>{text.noneAllowed(artifact.type)}</p>}
      {facts.length === 0 ? <p>{text.pluginQuiet}</p> : (
        <>
          <p>{text.pluginPrefix}<Commas items={facts} />.</p>
          <a className="side-link" href={`${siteUrl(pluginPath(artifact))}#access`}>{text.see(artifact.plugin)}</a>
        </>
      )}
    </SideSection>
  );
}

function Details({ artifact, page }: { artifact: Artifact; page: PageData }) {
  const { version, license, dependencies } = page.details!;
  const rows = [
    [strings.plugin.version, version ?? strings.plugin.notSet],
    [strings.plugin.license, license ?? strings.plugin.notSet],
    ...(artifact.category ? [[strings.plugin.category, strings.category(artifact.category)]] : []),
    [strings.plugin.dependsOn, strings.plugin.dependencies(dependencies.length)],
  ];
  return (
    <SideSection title={strings.plugin.details}>
      <dl className="details">
        {rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
      </dl>
    </SideSection>
  );
}

function Files({ page, external }: { page: PageData; external: boolean | undefined }) {
  const link = page.sourceUrl && (
    <a className="side-link" href={page.sourceUrl}>{external ? strings.files.externalSource : strings.files.source}</a>
  );
  if (page.files.length === 0) return link;
  return (
    <SideSection title={strings.files.title(page.files.length)}>
      <PathList paths={page.files} visible={VISIBLE_FILES} more={strings.files.more} />
      {page.hiddenFiles ? <p className="muted">{strings.files.hidden(page.hiddenFiles)}</p> : null}
      {link}
    </SideSection>
  );
}

/** The HTML was sanitized when the catalog was built (site/build/markdown.mjs). */
function Document({ document }: { document: RenderedDocument }) {
  return (
    <section className="document">
      <h2>{document.file}</h2>
      <div className="document-body">
        <div className="doc" dangerouslySetInnerHTML={{ __html: document.html }} />
        {document.restHtml && (
          <details>
            <summary>{strings.files.showRest(document.restTitles)}</summary>
            <div className="doc" dangerouslySetInnerHTML={{ __html: document.restHtml }} />
          </details>
        )}
      </div>
    </section>
  );
}

function SideSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="side-section"><h2>{title}</h2>{children}</section>;
}

function PathList({ paths, visible = paths.length, more }: { paths: string[]; visible?: number; more?: (n: number) => string }) {
  // One hidden item would take as much room as the control that shows it.
  const open = paths.length <= visible + 1 ? paths : paths.slice(0, visible);
  const rest = paths.slice(open.length);
  const items = (list: string[]) => <ul className="plain">{list.map((path) => <li key={path}><Path text={path} /></li>)}</ul>;
  if (paths.length === 0) return null;
  return <>{items(open)}{rest.length > 0 && <details className="more"><summary>{more?.(rest.length)}</summary>{items(rest)}</details>}</>;
}

/** A path or command that may break after every slash. */
function Path({ text }: { text: string }) {
  const parts = text.split('/');
  return <span className="mono">{parts.map((part, i) => <Fragment key={i}>{part}{i < parts.length - 1 && <>/<wbr /></>}</Fragment>)}</span>;
}

function PluginLink({ name, catalog }: { name: string; catalog: CatalogData }) {
  const plugin = catalog.artifacts.find((a) => a.type === 'plugin' && a.name === name);
  return plugin ? <a href={siteUrl(plugin.path)}>{name}</a> : name;
}

function Commas({ items }: { items: ReactNode[] }) {
  return items.map((item, i) => <Fragment key={i}>{i > 0 && ', '}{item}</Fragment>);
}

const pluginPath = (artifact: Artifact) => artifact.path.split('/').slice(0, 2).join('/') + '/';

function firstSentence(text: string): string {
  const end = /[.!?](?=\s+[A-Z"(])/.exec(text)?.index;
  return excerpt(end === undefined ? text : text.slice(0, end + 1), 0, 160);
}
