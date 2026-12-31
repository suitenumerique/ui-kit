import { Icon } from "../../src/components/icon";
import { XMark } from "../../src/components/icon/icons";
import { CunninghamProvider } from "../../src/components/provider";
import { UserAvatar } from "../../src/components/users";
import {
  MentionFile,
  MentionUser,
  type MentionFileType,
} from "../../src/components/mention";

const TEXT = {
  fontFamily: "var(--c--globals--font--families--base)",
  fontSize: "16px",
  lineHeight: "24px",
};

/** One line of text with every mention, next to the same line without any. */
export const TestMentionLines = () => (
  <CunninghamProvider currentLocale="en-US">
    <div style={{ ...TEXT, whiteSpace: "nowrap", padding: "20px" }}>
      <div data-testid="reference">Some text</div>
      {(["doc", "grist", "folder", "block"] as MentionFileType[]).map(
        (type) => (
          <div key={type} data-testid={`line-${type}`}>
            Some text <MentionFile type={type} label="Manifesto" href="#" />
          </div>
        ),
      )}
      <div data-testid="line-no-access">
        Some text <MentionFile type="doc" status="no-access" />
      </div>
      <div data-testid="line-user">
        Some text <MentionUser fullName="Amandine Salambo" href="#" />
      </div>
    </div>
  </CunninghamProvider>
);

export const TestMentionIcons = () => (
  <CunninghamProvider currentLocale="en-US">
    <div style={{ ...TEXT, padding: "20px" }}>
      <div data-testid="line">
        <MentionFile icon={<XMark />} label="Svg" href="#" />{" "}
        <MentionFile icon={<Icon name="bolt" />} label="Font" href="#" />{" "}
        <MentionFile
          icon={<UserAvatar fullName="Jules Verne" size="large" />}
          label="Avatar"
          href="#"
        />{" "}
        <MentionFile icon={<XMark size={12} />} label="Sized" href="#" />
      </div>
    </div>
  </CunninghamProvider>
);

export const TestMentionNarrow = () => (
  <CunninghamProvider currentLocale="en-US">
    <p data-testid="container" style={{ ...TEXT, width: "160px" }}>
      <MentionFile
        type="doc"
        label="Notes of the meeting about the budget"
        href="#"
      />
    </p>
  </CunninghamProvider>
);
