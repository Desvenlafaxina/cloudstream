import { createSignal } from "@roku-sdk/solid";
import { ButtonGroup } from "@roku-sdk/components";
import {
  defineAnchorNode,
  type AnchorNodeImplementation,
} from "@roku-sdk/rsg-ts";

const CloudStreamAppDescriptor = {
  componentName: "CloudStreamApp",
  extends: "Group" as const,
  inputFields: {},
  outputFields: {},
};

const sections = [
  "Inicio",
  "Buscar",
  "Favoritos",
  "Ajustes",
] as const;

const descriptions = [
  "Explora el catálogo de tus proveedores compatibles.",
  "La búsqueda estará disponible cuando se conecte un proveedor Roku.",
  "Tus películas y series guardadas aparecerán aquí.",
  "Configura idioma, subtítulos y reproducción.",
] as const;

const CloudStreamApp: AnchorNodeImplementation<
  typeof CloudStreamAppDescriptor
> = () => {
  const [activeSection, setActiveSection] = createSignal(0);

  return (
    <group width={1920} height={1080}>
      <rectangle color="0x101014FF" width={1920} height={1080} />
      <rectangle color="0x17171EFF" width={1920} height={1080} />
      <label
        color="0xFFFFFFFF"
        translation={[92, 54]}
        text="CloudStream"
        width={650}
        height={84}
      />
      <label
        color="0xA7A7B4FF"
        translation={[95, 139]}
        text="ROKU EDITION"
        width={360}
        height={34}
      />
      <rectangle
        color="0x34343FFF"
        translation={[92, 208]}
        width={1736}
        height={2}
      />
      <buttonGroup
        buttons={[...sections]}
        translation={[100, 280]}
        itemSpacing={22}
        onButtonFocused={(index: number) => setActiveSection(index)}
        onButtonSelected={(index: number) => setActiveSection(index)}
      />
      <rectangle
        color="0x24242DFF"
        translation={[620, 250]}
        width={1160}
        height={650}
      />
      <label
        color="0xFFFFFFFF"
        translation={[700, 320]}
        text={sections[activeSection()]}
        width={950}
        height={86}
      />
      <label
        color="0xC2C2CCFF"
        translation={[700, 430]}
        text={descriptions[activeSection()]}
        width={950}
        height={110}
      />
      <label
        color="0x8D8D99FF"
        translation={[700, 790]}
        text="Base Roku OS 16 · RSG 2.0"
        width={800}
        height={44}
      />
      <label
        color="0x85858FFF"
        translation={[95, 1000]}
        text="Usa las flechas y OK del control remoto para navegar."
        width={1000}
        height={42}
      />
    </group>
  );
};

export default defineAnchorNode(
  CloudStreamAppDescriptor,
  CloudStreamApp,
);
