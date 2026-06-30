#!/usr/bin/env node

const fs = require("fs");
const { marked } = require("marked");
const puppeteer = require("puppeteer");

const OUTPUT = "Eduardo Ruiz Macias - Resume.pdf";

function preprocess(src) {
  let md = fs.readFileSync(src, "utf8");

  md = md.replace(/> \[!IMPORTANT\]\n(?:>.*\n?)*/g, "");
  md = md.replace(/<a [^>]*>!\[.*?\]\(.*?\)<\/a>\n*/g, "");

  md = md.replace(
    "</h1>",
    '</h1>\n<p class="contact">eduarbo@gmail.com | github.com/eduarbo</p>'
  );

  return md.replace(/\n{3,}/g, "\n\n").trim();
}

function transformHtml(html) {
  const sections = html.split(/(<h2[\s\S]*?<\/h2>)/);
  let inEducation = false;

  return sections
    .map((chunk) => {
      if (/<h2[\s>].*?education/i.test(chunk)) {
        inEducation = true;
        return chunk;
      }
      if (/<h2[\s>]/.test(chunk)) {
        inEducation = false;
        return chunk;
      }

      if (inEducation) {
        return chunk.replace(
          /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<em>([\s\S]*?)<\/em><\/p>/g,
          (_, h3Inner, pBody, dates) => {
            const degree = h3Inner.replace(/<[^>]+>/g, "").trim();
            return (
              `<p class="entry"><span class="entry-main">${pBody.trim()}</span><span class="date">${dates.trim()}</span></p>\n` +
              `<p class="entry-sub">${degree}</p>`
            );
          }
        );
      }

      // Experience: keep <a> links from h3 for company names
      return chunk.replace(
        /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p><strong>([\s\S]*?)<\/strong>\s*\n?<em>([\s\S]*?)<\/em><\/p>/g,
        (_, h3Inner, title, dates) => {
          return `<p class="entry"><span class="entry-main"><strong>${title.trim()}</strong> at ${h3Inner.trim()}</span><span class="date">${dates.trim()}</span></p>`;
        }
      );
    })
    .join("");
}

async function main() {
  const md = preprocess("README.md");
  const css = fs.readFileSync("resume.css", "utf8");

  let html = marked.parse(md);
  html = transformHtml(html);

  const doc = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>${css}</style></head>
<body>${html}</body></html>`;

  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.setContent(doc, { waitUntil: "networkidle0" });
  const pdf = await page.pdf({
    format: "Letter",
    printBackground: true,
    preferCSSPageSize: true,
  });
  await browser.close();

  fs.writeFileSync(OUTPUT, pdf);
  console.log(
    `Generated ${OUTPUT} (${(pdf.length / 1024).toFixed(0)} KB)`
  );
}

main().catch((err) => {
  console.error("Build failed:", err.message);
  process.exit(1);
});
