import React from 'react'
import {
  Command,
  FolderOpen,
  Paperclip,
  Search,
  SquarePen,
  Star,
} from 'lucide-react'

import palette from '@/assets/screenshots/palette.png'
import vaults from '@/assets/screenshots/vaults.png'
import FeatureCard from '@/components/landing/features-section/FeatureCard'
import ItemTypeList from '@/components/landing/features-section/ItemTypeList'
import Screenshot from '@/components/showcase/Screenshot'
import Section from '@/components/showcase/Section'

type Props = {}

const FeaturesSection = ({}: Props) => {
  return (
    <Section
      id="features"
      label="Features"
      heading="Everything in one place"
      lead="Seven kinds of items, in collections of your own, found in a moment."
    >
      <ItemTypeList />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FeatureCard icon={FolderOpen} title="Collections">
          Group items in collections. One item can be in several.
        </FeatureCard>
        <FeatureCard icon={Search} title="Search">
          Search titles, tags, types and text from the header.
        </FeatureCard>
        <FeatureCard icon={Command} title="Command palette">
          Ctrl+K (⌘K on a Mac) finds items and pages, and runs actions.
        </FeatureCard>
        <FeatureCard icon={SquarePen} title="Editors">
          Code gets a code editor with six themes. Notes and prompts get Write
          and Preview tabs.
        </FeatureCard>
        <FeatureCard icon={Paperclip} title="Files and images">
          Upload images and files, import many at once, and download them again.
        </FeatureCard>
        <FeatureCard icon={Star} title="Favorites and pins">
          Star what you use often, and pin it to the dashboard.
        </FeatureCard>
      </ul>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <Screenshot
          image={palette}
          alt="The command palette, with two items found for docker"
          crop="palette"
          caption="The command palette finds items and pages, and runs actions."
        />
        <Screenshot
          image={vaults}
          alt="The list of vaults in Settings: work, with Open and Forget, and vault, which is open"
          crop="vaults"
          caption="Several vaults: switch in Settings, in the palette or with devvault use."
        />
      </div>
    </Section>
  )
}

export default FeaturesSection
