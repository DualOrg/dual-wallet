import { getEbusApi } from "@/api/web-sdk-client";
import { executeInventoryAction } from "@/app/_services/action-executor.client";
import {
  base64urlToBytes,
  signActionWithPasskey,
} from "@/app/_adapters/webauthn.client";

jest.mock("@/api/web-sdk-client", () => ({
  getEbusApi: jest.fn(),
  normalizeApiError: jest.fn(async (error: unknown) => ({
    message: error instanceof Error ? error.message : "Action failed",
    status: 400,
  })),
}));

jest.mock("@/app/_adapters/webauthn.client", () => ({
  base64urlToBytes: jest.fn(),
  signActionWithPasskey: jest.fn(),
}));

const mockedApi = jest.mocked(getEbusApi);
const mockedPasskey = jest.mocked(signActionWithPasskey);
const mockedBase64urlToBytes = jest.mocked(base64urlToBytes);

describe("executeInventoryAction", () => {
  const action = { pickup: { id: "object-1" } };
  // What prepare fills in (salts, the object nonce) is part of the challenge.
  const preparedAction = {
    setAttributes: {
      id: "object-1",
      expectedObjectNonce: 3,
      attributes: [
        {
          key: "tier",
          value: "vip",
          salt: "0x000102030405060708090a0b0c0d0e0f",
        },
      ],
    },
  };

  beforeEach(() => jest.clearAllMocks());

  // What the challenge covers besides the action: sent back unchanged.
  const signed = {
    refs: [{ id: "0x0000000000000000000000a1", nonce: 3 }],
    salt: `0x${"0".repeat(64)}`,
    deadline: 1_900_000_000,
  };

  it("sends the prepared refs, salt and deadline without auth for email sessions", async () => {
    const executeAction = jest
      .fn()
      .mockResolvedValue({ actionId: "action-1", steps: [] });
    const prepareAction = jest.fn().mockResolvedValue({
      ...signed,
      challenge: "AQIDBA",
      action: preparedAction,
    });
    mockedApi.mockReturnValue({
      executeAction,
      prepareAction,
    } as unknown as ReturnType<typeof getEbusApi>);

    await executeInventoryAction(action, "email");

    expect(prepareAction).toHaveBeenCalledWith({
      prepareExecuteRequest: { action },
    });
    expect(mockedPasskey).not.toHaveBeenCalled();
    expect(executeAction).toHaveBeenCalledWith({
      executeRequest: { action: preparedAction, ...signed },
    });
  });

  it("prepares and signs the exact action challenge for passkey sessions", async () => {
    const executeAction = jest
      .fn()
      .mockResolvedValue({ actionId: "action-1", steps: [] });
    const prepareAction = jest.fn().mockResolvedValue({
      ...signed,
      challenge: "AQIDBA",
      action: preparedAction,
    });
    mockedApi.mockReturnValue({
      executeAction,
      prepareAction,
    } as unknown as ReturnType<typeof getEbusApi>);
    mockedPasskey.mockResolvedValue({
      credentialId: "credential-1",
      authenticatorData: "auth-data",
      clientDataJson: "client-data",
      signatureR: "0x01",
      signatureS: "0x02",
    });

    await executeInventoryAction(action, "passkey");

    expect(prepareAction).toHaveBeenCalledWith({
      prepareExecuteRequest: { action },
    });
    expect(mockedPasskey).toHaveBeenCalledWith("AQIDBA");
    expect(executeAction).toHaveBeenCalledWith({
      executeRequest: {
        action: preparedAction,
        ...signed,
        auth: {
          type: "webauthn",
          challenge: "AQIDBA",
          credentialId: "credential-1",
          authenticatorData: "auth-data",
          clientDataJson: "client-data",
          signatureR: "0x01",
          signatureS: "0x02",
        },
      },
    });
  });

  it("uses the EOA controller address only for personal_sign", async () => {
    const executeAction = jest
      .fn()
      .mockResolvedValue({ actionId: "action-1", steps: [] });
    const prepareAction = jest.fn().mockResolvedValue({
      ...signed,
      challenge: "AQIDBA",
      action: preparedAction,
    });
    const request = jest.fn().mockResolvedValue("0xsignature");
    mockedApi.mockReturnValue({
      executeAction,
      prepareAction,
    } as unknown as ReturnType<typeof getEbusApi>);
    mockedBase64urlToBytes.mockReturnValue(Uint8Array.from([1, 2, 3, 4]));
    Object.defineProperty(window, "ethereum", {
      configurable: true,
      value: { request },
    });

    await executeInventoryAction(action, "eoa", "0xcontroller");

    expect(request).toHaveBeenCalledWith({
      method: "personal_sign",
      params: ["0x01020304", "0xcontroller"],
    });
    expect(executeAction).toHaveBeenCalledWith({
      executeRequest: {
        action: preparedAction,
        ...signed,
        auth: {
          type: "personal_sign",
          challenge: "AQIDBA",
          signature: "0xsignature",
        },
      },
    });
  });

  it("sends an empty refs list and the drawn salt for a mint", async () => {
    const mint = { mint: { templateId: "template-1", num: 1 } };
    const mintSigned = {
      refs: [],
      salt: `0x${"ab".repeat(32)}`,
      deadline: 1_900_000_000,
    };
    const executeAction = jest
      .fn()
      .mockResolvedValue({ actionId: "action-1", steps: [] });
    const prepareAction = jest.fn().mockResolvedValue({
      ...mintSigned,
      challenge: "AQIDBA",
      action: mint,
    });
    mockedApi.mockReturnValue({
      executeAction,
      prepareAction,
    } as unknown as ReturnType<typeof getEbusApi>);
    mockedPasskey.mockResolvedValue({
      credentialId: "credential-1",
      authenticatorData: "auth-data",
      clientDataJson: "client-data",
      signatureR: "0x01",
      signatureS: "0x02",
    });

    await executeInventoryAction(mint, "passkey");

    const request = executeAction.mock.calls[0][0].executeRequest;
    expect(request).toEqual(
      expect.objectContaining({ action: mint, ...mintSigned }),
    );
    expect(request).not.toHaveProperty("nonce");
  });
});
