import { botLook } from "@/lib/bot-looks";
import Markdown from "react-markdown";
import type { EmbedMessage } from "@/lib/embed-message";

function Text({ children }: { children: string }) {
  return (
    <div className="discord-message-text">
      <Markdown
        components={{
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}

export function EmbedMessagePreview({ message }: { message: EmbedMessage }) {
  return (
    <div className="community-message">
      <div className="mb-2 flex items-center gap-2 text-base">
        <img src={botLook(5).face} alt="" className="size-7 rounded-full" />
        <b style={botLook(5).name}>rival</b>
        <span className="discord-app-badge">✓ APP</span>
      </div>
      {message.content && <Text>{message.content}</Text>}
      {message.embeds.map((embed, i) => (
        <div
          key={i}
          className="community-embed"
          style={
            embed.color === undefined
              ? undefined
              : { borderLeftColor: `#${embed.color.toString(16).padStart(6, "0")}` }
          }
        >
          {embed.thumbnail && (
            <img
              src={embed.thumbnail.url}
              alt="Embed thumbnail"
              className="float-right ml-3 size-16 rounded object-cover"
              loading="lazy"
            />
          )}
          {embed.author && (
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
              {embed.author.icon_url && (
                <img src={embed.author.icon_url} alt="" className="size-5 rounded-full" />
              )}
              <a href={embed.author.url} target="_blank" rel="noreferrer">
                {embed.author.name}
              </a>
            </div>
          )}
          {embed.title && (
            <div className="mb-1 font-semibold">
              <a href={embed.url} target="_blank" rel="noreferrer">
                {embed.title}
              </a>
            </div>
          )}
          {embed.description && <Text>{embed.description}</Text>}
          {embed.fields && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {embed.fields.map((field, n) => (
                <div key={n} className={field.inline ? "min-w-0" : "col-span-3"}>
                  <b className="text-sm">{field.name}</b>
                  <Text>{field.value}</Text>
                </div>
              ))}
            </div>
          )}
          {embed.image && (
            <img
              src={embed.image.url}
              alt="Embed image"
              className="mt-3 max-h-80 w-full rounded object-contain"
              loading="lazy"
            />
          )}
          {(embed.footer || embed.timestamp) && (
            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
              {embed.footer?.icon_url && (
                <img src={embed.footer.icon_url} alt="" className="size-4 rounded-full" />
              )}
              {embed.footer?.text}
              {embed.timestamp && (
                <span>
                  {embed.footer && " · "}
                  {new Date(embed.timestamp).toLocaleString("en-GB", { timeZone: "UTC" })} UTC
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
