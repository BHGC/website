[![build](https://github.com/BHGC/website/actions/workflows/build.yaml/badge.svg)](https://github.com/BHGC/website/actions/workflows/build.yaml)


BHGC Website
============

The source of the [BHGC website].  It is a static site built with
[Eleventy].  It works on phones and computers, and it can be installed as
an app that also works offline.


## Editing the site

No installation is needed.  Sign up for a GitHub account, send your
username to admin[at]bhgc.org to get permission to edit, and then click
the edit icon in the footer of any page on the [BHGC website].  Saving
(committing) a change to the `master` branch rebuilds and publishes the
site within a few minutes.  Progress and errors are shown in
[GitHub Actions].

| What                          | Where                                          |
|-------------------------------|------------------------------------------------|
| Page text (Markdown)          | `content/`                                     |
| Flying sites                  | `content/sites/sites.dcf`                      |
| Front-page panel, Join phase  | [`data/settings.js`](data/settings.js)         |
| Text of the front-page panels | [`templates/announcements/`](templates/announcements/) |
| Menu, header, footer          | `templates/base.njk`                           |

A mistake in `sites.dcf` stops the build with a message naming the line or
the site, and the published site stays as it was.

To add a region, give its sites a tag, e.g. `Tags: Shasta`, create
`content/sites/shasta/index.md` with the two lines below, and link to it
from `content/sites/index.md`:

```
# Flying Sites - Shasta

{% siteList country="USA", tag="Shasta" %}
```


## Working on your own computer

Install [Node.js] (version 22 recommended), then:

```sh
npm install     # once
npm start       # preview at http://localhost:8080/, updates as you edit
npm test        # check the code and sites.dcf
npm run build   # write the site to _site/
```


## Offline use

On Android, open the site in Chrome and choose "Install app" or "Add to
Home screen" from the menu.  On iPhone and iPad, open it in Safari, tap
Share, and choose "Add to Home Screen".  All pages are saved on the device.
Weather, webcams, maps, trackers, databases and forms are on other sites and
still need a connection.


[BHGC website]: https://www.bhgc.org/
[GitHub Actions]: https://github.com/BHGC/website/actions/workflows/build.yaml
[Eleventy]: https://www.11ty.dev/
[Node.js]: https://nodejs.org/
