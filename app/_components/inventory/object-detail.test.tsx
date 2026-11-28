import { fireEvent, render, screen, within } from "@testing-library/react";
import { ObjectDetail } from "@/app/_components/inventory/object-detail";
import type { ObjectDetail as ObjectDetailModel } from "@/app/_domain/inventory";

jest.mock("@/app/_components/inventory/object-visual", () => ({
  ObjectVisual: ({ name }: { name: string }) => (
    <div data-testid="object-front">{name}</div>
  ),
}));

jest.mock("next-intl", () => ({
  useLocale: () => "en",
  useFormatter: () => ({
    dateTime: (value: Date) => value.toISOString(),
  }),
  useTranslations:
    () =>
    (key: string): string =>
      ({
        notAvailable: "Not available",
        details: "Object details",
        description: "Verified identity",
        name: "Name",
        descriptionLabel: "Description",
        image: "Image",
        metadata: "Metadata",
        customData: "Custom data",
        systemData: "System data",
        noCustomData: "No custom data",
        smartObject: "Smart object",
        cardSides: "Card sides",
        frontSide: "Front",
        backSide: "Back",
        moreOptions: "More pass options",
        showDetails: "Show details",
        closeDetails: "Close pass details",
        objectInformation: "Object information",
        actions: "Object actions",
        showActions: "Show object actions",
        category: "Category",
        edition: "Edition",
        owner: "Owner",
        version: "Version",
        created: "Created",
        modified: "Last updated",
        stateHash: "State hash",
        contentHash: "Content hash",
        leaf: "Leaf",
        contentCommitment: "Content commitment",
        templateId: "Template ID",
      })[key] ?? key,
}));

const item: ObjectDetailModel = {
  id: "object-123",
  name: "Aurelia S7",
  description: "A product passport",
  category: "digital-product-passport",
  edition: 1,
  owner: "0x1234",
  templateId: "template-123",
  version: 1,
  stateHash: "state-hash",
  contentHash: "content-hash",
  createdAt: new Date("2026-08-11T12:00:00Z"),
  modifiedAt: new Date("2026-08-11T12:01:00Z"),
  custom: {
    manufacturer: "Aurelia Instruments",
    compliance: {
      certifications: ["CE", "ISO 9001"],
      verified: true,
    },
  },
  system: { source: "publisher" },
};

describe("ObjectDetail", () => {
  it("shows only the pass until details are requested from the menu", () => {
    render(<ObjectDetail item={item} />);

    expect(screen.getByTestId("object-front")).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 2, name: "Aurelia S7" }),
    ).toBeTruthy();
    expect(screen.getByText("A product passport")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Metadata" })).toBeNull();
    expect(
      document
        .querySelector(".wallet-pass-stage")
        ?.contains(screen.getByRole("button", { name: "More pass options" })),
    ).toBe(false);
    expect(
      document
        .querySelector(".wallet-pass-top-controls")
        ?.contains(screen.getByRole("button", { name: "More pass options" })),
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "More pass options" }));
    fireEvent.click(screen.getByRole("button", { name: "Show details" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();
    expect(
      within(dialog).getByRole("heading", { name: "Metadata" }),
    ).toBeTruthy();
    expect(within(dialog).getByText("A product passport")).toBeTruthy();
    expect(
      within(dialog).getByRole("heading", { name: "Custom data" }),
    ).toBeTruthy();
    const custom = within(dialog).getByLabelText("Custom data");
    expect(custom.textContent).toBe(JSON.stringify(item.custom, null, 2));
    expect(
      within(dialog).getByRole("heading", { name: "System data" }),
    ).toBeTruthy();
    expect(within(dialog).getByText("publisher")).toBeTruthy();
    expect(
      within(dialog).getByRole("heading", { name: "Object information" }),
    ).toBeTruthy();
    expect(within(dialog).getByText("state-hash")).toBeTruthy();
    expect(within(dialog).getByText("content-hash")).toBeTruthy();
  });

  it("shows the leaf and content commitment of a protocol version 4 object", () => {
    render(
      <ObjectDetail
        item={{
          ...item,
          stateHash: undefined,
          contentHash: undefined,
          leaf: "0xleaf",
          contentCommitment: "0xcommitment",
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "More pass options" }));
    fireEvent.click(screen.getByRole("button", { name: "Show details" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Leaf")).toBeTruthy();
    expect(within(dialog).getByText("0xleaf")).toBeTruthy();
    expect(within(dialog).getByText("0xcommitment")).toBeTruthy();
    expect(within(dialog).queryByText("State hash")).toBeNull();
    expect(within(dialog).queryByText("Content hash")).toBeNull();
  });

  it("leaves an assigned card face unchanged", () => {
    render(
      <ObjectDetail
        item={{
          ...item,
          display: {
            kind: "document",
            url: "/api/public/objects/object-123/display/card",
            mediaType: "image/svg+xml",
            interactive: false,
            revision: "face-1",
          },
        }}
      />,
    );

    expect(screen.getByTestId("object-front")).toBeTruthy();
    expect(
      screen.queryByRole("heading", { level: 2, name: "Aurelia S7" }),
    ).toBeNull();
    expect(screen.queryByText("A product passport")).toBeNull();
    expect(
      document.querySelector(".wallet-pass-stage")?.classList,
    ).not.toContain("is-html-display");
  });

  it("gives an HTML face enough height to display its interactive content", () => {
    render(
      <ObjectDetail
        item={{
          ...item,
          display: {
            kind: "document",
            url: "/api/public/objects/object-123/display/card",
            mediaType: "text/html; charset=utf-8",
            aspectRatio: "16/10",
            interactive: true,
            revision: "face-2",
          },
        }}
      />,
    );

    const stage = document.querySelector<HTMLElement>(".wallet-pass-stage");
    expect(stage?.classList).toContain("is-html-display");
    expect(stage?.style.aspectRatio).toBe("");
  });

  it("respects the declared aspect ratio of an external HTML face", () => {
    render(
      <ObjectDetail
        item={{
          ...item,
          display: {
            kind: "external-document",
            url: "https://passport.example/viewer?object_id=object-123",
            mediaType: "text/html",
            aspectRatio: "16/10",
            interactive: true,
            revision: "face-3",
          },
        }}
      />,
    );

    const stage = document.querySelector<HTMLElement>(".wallet-pass-stage");
    expect(stage?.classList).not.toContain("is-html-display");
    expect(stage?.style.aspectRatio).toBe("16 / 10");
  });

  it("states the object's own name and category", () => {
    render(<ObjectDetail item={item} />);

    const identity = document.querySelector(".wallet-object-identity");
    expect(identity?.querySelector("h1")?.textContent).toBe(item.name);
    expect(identity?.querySelector("p")?.textContent).toContain(
      item.category ?? "",
    );
  });

  it("opens template actions from the top-left lightning button", () => {
    render(<ObjectDetail item={item} actions={<div>Action controls</div>} />);

    expect(
      document
        .querySelector(".wallet-pass-top-controls")
        ?.contains(screen.getByRole("button", { name: "Show object actions" })),
    ).toBe(true);
    // Carries its own visible label: a lightning bolt alone does not say what
    // the control does.
    expect(
      screen.getByRole("button", { name: "Show object actions" }).textContent,
    ).not.toBe("");

    fireEvent.click(
      screen.getByRole("button", { name: "Show object actions" }),
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Action controls")).toBeTruthy();
  });
});
