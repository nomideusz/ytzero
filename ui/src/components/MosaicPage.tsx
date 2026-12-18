import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./ui/utils";
import "./MosaicPage.css";

/** The frame of a page whose content is a wall of video, edge to edge. */
export const MosaicPage = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function MosaicPage({ className, ...props }, ref) {
  return <div ref={ref} className={cx("mosaic-page", className)} {...props} />;
});

/** A word that labels a part of such a page. */
export function MosaicWord({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cx("mosaic-word", className)} {...props} />;
}

/** A label with the words that narrow what follows it (`Tabs` with `variant="words"`) and its tools. */
export function MosaicHeadline({ title, tools, children }: { title?: ReactNode; tools?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mosaic-headline">
      {title && <MosaicWord>{title}</MosaicWord>}
      {children}
      {tools && <div className="mosaic-headline__tools">{tools}</div>}
    </div>
  );
}
