/* These pages were first made inside Claude, where saving a file goes through claude.use('downloads').
   Here a plain browser download does the same job. Everything else is kept in localStorage by the pages themselves. */
if (!window.claude) window.claude = { use: async name => name !== 'downloads' ? null : { save: async ({ filename, data }) => {
  const a = document.createElement('a'), url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
} } };
