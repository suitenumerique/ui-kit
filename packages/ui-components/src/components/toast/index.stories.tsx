import { Meta, StoryObj } from "@storybook/react";
import React, { useEffect } from "react";
import { Toast } from ":/components/toast/index";
import { CircleCheckFilled } from ":/components/icon/icons/CircleCheckFilled";
import { Button } from ":/components/button";
import {
  toast,
  ToastProvider,
  useToastProvider,
} from ":/components/toast/ToastProvider";
import { VariantType } from ":/utils/VariantUtils";

const meta: Meta<typeof Toast> = {
  title: "Components/Toast",
  component: Toast,
  args: {
    children: "Corrupti vestigium aiunt aeneus demulceo consequatur.",
    duration: 30000,
    disableAnimate: true,
  },
};

export default meta;
type Story = StoryObj<typeof Toast>;

export const Demo: Story = {
  render: () => {
    const { toast } = useToastProvider();
    const TYPES = [
      VariantType.INFO,
      VariantType.SUCCESS,
      VariantType.WARNING,
      VariantType.ERROR,
      VariantType.NEUTRAL,
    ];

    useEffect(() => {
      toast("Adhuc civis creber super amita", VariantType.SUCCESS, {
        primaryLabel: "Read more",
        primaryOnClick: () => {
          // eslint-disable-next-line no-alert
          alert("Clicked here !");
        },
      });
    }, []);

    return (
      <div style={{ height: "300px" }}>
        <Button
          onClick={() => {
            const type = TYPES[Math.floor(Math.random() * TYPES.length)];
            toast("Adhuc civis creber super amita", type, {
              primaryLabel: "Primary",
              primaryOnClick: () => {
                // eslint-disable-next-line no-alert
                alert("Clicked here !");
              },
            });
          }}
        >
          Create toast!
        </Button>
      </div>
    );
  },
};

export const Info: Story = {
  args: {
    type: VariantType.INFO,
  },
};

export const InfoWithButton: Story = {
  args: {
    type: VariantType.INFO,
    primaryLabel: "Primary",
  },
};

export const WithLabelledButtons: Story = {
  args: {
    type: VariantType.INFO,
    tertiaryLabel: "Later",
    primaryLabel: "Retry",
  },
};

export const InfoCustom: Story = {
  args: {
    type: VariantType.INFO,
    actions: (
      <>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
      </>
    ),
  },
};

export const Success: Story = {
  args: {
    type: VariantType.SUCCESS,
  },
};

export const Warning: Story = {
  args: {
    type: VariantType.WARNING,
  },
};

export const Error: Story = {
  args: {
    type: VariantType.ERROR,
  },
};

export const Neutral: Story = {
  args: {
    type: VariantType.NEUTRAL,
  },
};

export const CustomIcon: Story = {
  args: {
    type: VariantType.SUCCESS,
    icon: <CircleCheckFilled size={24} />,
    children: "Document uploaded",
  },
};

export const HiddenIcon: Story = {
  args: {
    type: VariantType.INFO,
    hideIcon: true,
    children: "Document 1 moved to Document 2",
  },
};

export const WithProgress: Story = {
  render: () => {
    const { toast } = useToastProvider();
    return (
      <div style={{ height: "300px" }}>
        <Button
          onClick={() =>
            toast("Uploading document…", VariantType.INFO, {
              progress: 45,
              disableAnimate: true,
            })
          }
        >
          Create toast with progress
        </Button>
      </div>
    );
  },
};

export const WithActions: Story = {
  render: () => {
    const { toast, dismissToast } = useToastProvider();
    return (
      <div style={{ height: "300px" }}>
        <Button
          onClick={() => {
            const id = toast(
              "Document 1 moved to Document 2",
              VariantType.INFO,
              {
                progress: 15,
                disableAnimate: true,
                actions: [
                  {
                    label: "See",
                    onClick: () => alert("Navigate to document"),
                  },
                  { label: "Cancel", onClick: () => dismissToast(id) },
                ],
              },
            );
          }}
        >
          Create toast with actions
        </Button>
      </div>
    );
  },
};

export const Closable: Story = {
  render: () => {
    const { toast } = useToastProvider();
    return (
      <div style={{ height: "300px" }}>
        <Button
          onClick={() =>
            toast("Document 1 moved to Document 2", VariantType.INFO, {
              canClose: true,
            })
          }
        >
          Create closable toast
        </Button>
      </div>
    );
  },
};

export const Stacked: Story = {
  render: () => {
    const { toast } = useToastProvider();
    let count = 0;
    return (
      <div style={{ height: "300px" }}>
        <Button
          onClick={() => {
            count += 1;
            toast(`Document ${count} moved to Folder`, VariantType.SUCCESS);
          }}
        >
          Create toast (click several times)
        </Button>
      </div>
    );
  },
};

export const OutsideReact: Story = {
  render: () => (
    <div style={{ height: "300px" }}>
      <Button onClick={() => toast("Something went wrong", VariantType.ERROR)}>
        Create toast without the hook
      </Button>
    </div>
  ),
};

const UploadContent = ({
  progress,
  close,
}: {
  progress: number;
  close: () => void;
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
      padding: "8px 12px",
      border:
        "1px solid var(--c--contextuals--border--semantic--neutral--tertiary)",
      borderRadius: "8px",
      background: "var(--c--contextuals--background--surface--primary)",
    }}
  >
    <span style={{ flex: 1 }}>report.pdf {progress}%</span>
    <Button size="small" variant="tertiary" onClick={close}>
      {progress < 100 ? "Cancel" : "Close"}
    </Button>
  </div>
);

export const CustomContent: Story = {
  render: () => {
    const { toast, updateToast } = useToastProvider();
    const start = () => {
      let progress = 0;
      const id = toast("Uploading report.pdf", VariantType.INFO, {
        disableAnimate: true,
        render: ({ close }) => <UploadContent progress={0} close={close} />,
      });
      const timer = setInterval(() => {
        progress += 20;
        const render = ({ close }: { close: () => void }) => (
          <UploadContent progress={progress} close={close} />
        );
        if (progress < 100) {
          // Only the content changes: nothing is announced.
          updateToast(id, { render });
          return;
        }
        clearInterval(timer);
        // A new message: announced once.
        updateToast(id, { message: "report.pdf uploaded", render });
      }, 1000);
    };
    return (
      <div style={{ height: "300px" }}>
        <Button onClick={start}>Start upload</Button>
      </div>
    );
  },
};

const PositionTrigger = ({
  label,
  buttonAtBottom = false,
}: {
  label: string;
  // Keeps the button clear of toasts raised at the top of the screen.
  buttonAtBottom?: boolean;
}) => {
  const { toast } = useToastProvider();
  return (
    <div
      style={{
        height: "300px",
        display: "flex",
        alignItems: buttonAtBottom ? "flex-end" : "flex-start",
      }}
    >
      <Button
        onClick={() =>
          toast("Document moved", VariantType.INFO, {
            disableAnimate: true,
            progress: 15,
          })
        }
      >
        {label}
      </Button>
    </div>
  );
};

export const PositionTopLeft: Story = {
  render: () => (
    <ToastProvider position="top-left">
      <PositionTrigger label="Create toast (top-left)" buttonAtBottom />
    </ToastProvider>
  ),
};

export const PositionBottomRight: Story = {
  render: () => (
    <ToastProvider position="bottom-right">
      <PositionTrigger label="Create toast (bottom-right)" />
    </ToastProvider>
  ),
};

export const PositionTopRight: Story = {
  render: () => (
    <ToastProvider position="top-right">
      <PositionTrigger label="Create toast (top-right)" buttonAtBottom />
    </ToastProvider>
  ),
};
