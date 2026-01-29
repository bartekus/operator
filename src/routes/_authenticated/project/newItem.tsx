import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router"
import { useState } from "react"

import { projectCollection, todoCollection } from "@/lib/collections"
import { authClient } from "@/lib/auth-client"
import GridBackground from "@/components/GridBackground"
import Header from "@/components/Header"
import CreationModal from "@/components/CreationModal"
import SearchInput from "@/components/SearchInput"
import OptionsList from "@/components/OptionsList"
import { CREATION_OPTIONS, type CreationOption } from "@/lib/constants"
import { useLiveQuery } from "@tanstack/react-db"

export const Route = createFileRoute(`/_authenticated/project/newItem`)({
  component: IndexRedirect,
  ssr: false,
  beforeLoad: async () => {
    const res = await authClient.getSession()
    if (!res.data?.session) {
      throw redirect({
        to: `/login`,
        search: {
          // Use the current location to power a redirect after login
          // (Do not use `router.state.resolvedLocation` as it can
          // potentially lag behind the actual current location)
          redirect: location.href,
        },
      })
    }
  },
  loader: async () => {
    await Promise.all([projectCollection.preload(), todoCollection.preload()])

    return null
  },
})

function IndexRedirect() {
  const navigate = useNavigate();
  const { data: projects } = useLiveQuery((q) => q.from({ projectCollection }))
  const [searchQuery, setSearchQuery] = useState("")

  const filteredOptions = CREATION_OPTIONS.filter((option) =>
    option.label.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleSelectOption = (option: CreationOption) => {
    // Stub navigation - routes will be implemented later
    // For now, just log or navigate to a placeholder
    console.log("Selected option:", option)
    // navigate({ to: option.path })
    if (projects.length > 0) {
      const firstProject = projects[0]
      navigate({
        to: `/project/$projectId`,
        params: { projectId: firstProject.id.toString() },
        replace: true,
      })
    }
  }

  const handleModalClose = () => {
    // Modal is always open, but if user presses escape, we could navigate away
    // For now, do nothing since modal should stay open
  }

  return (
    <GridBackground>
      <div className="min-h-screen flex items-center justify-center pt-2">
        <CreationModal open={true} onOpenChange={handleModalClose}>
          <div className="space-y-4">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="What would you like to create?"
            />
            <OptionsList
              options={filteredOptions}
              onSelect={handleSelectOption}
            />
          </div>
        </CreationModal>
      </div>
    </GridBackground>
  )
}

// function IndexRedirect() {
//   const navigate = useNavigate()
//   const { data: projects } = useLiveQuery((q) => q.from({ projectCollection }))
//
//   useEffect(() => {
//     if (projects.length > 0) {
//       const firstProject = projects[0]
//       navigate({
//         to: `/project/$projectId`,
//         params: { projectId: firstProject.id.toString() },
//         replace: true,
//       })
//     }
//   }, [projects, navigate])
//
//   return (
//     <div className="p-6">
//       <div className="text-center">
//         <p className="text-gray-500">Loading projects...</p>
//       </div>
//     </div>
//   )
// }
